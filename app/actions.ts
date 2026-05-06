'use server'

import OpenAI from "openai";
import { Attachment } from "./types";
import { prisma } from "../lib/prisma"
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";
import { cookies } from "next/headers";
import { MODEL_CONFIG } from "./types";
import { redis } from "@/lib/redis";
const openai = new OpenAI({
  baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  apiKey: process.env.QWEN_API_KEY
})
// 模型配置

export type ModelId = keyof typeof MODEL_CONFIG;
export async function askAI(prompt: string, files: Attachment[] = [], model: string = "qwen-plus"): Promise<{
  content: string | null;
  usage?: { total_tokens: number };
  error?: string;
}> {
  try {
    //1.获取模型配置
    const modelConfig = MODEL_CONFIG[model as ModelId] || MODEL_CONFIG['qwen-turbo'];

    //2.如果是付费模型，先检查余额
    if (!modelConfig.isFree) {
      const balanceCheck = await checkBalance(1); // 预扣一个token检查
      if (!balanceCheck.sufficent) {
        return {
          content: null,
          error: 'INSUFFICIENT_BALANCE',
          usage: { total_tokens: 0 }
        }
      }
    }
    //适配多模态的数据拼接过程
    const payloadContent: any[] = [];

    //3.文字内容入队
    if (prompt.trim()) {
      payloadContent.push({ type: "text", text: prompt });
    }
    //4.检查是否有文件, 按照 OpenAI 多模态格式入队
    files.forEach(f => {
      if (f.type.startsWith('image/')) {
        payloadContent.push({ type: "image_url", image_url: { url: f.dataUrl } });
      } else {
        payloadContent.push({ type: "text", text: `\n[在此处提供了一个文档 ${f.name}，此处暂时只传文件名]` });
      }
    })
    //5.调用AI
    const completion = await openai.chat.completions.create({
      messages: [{ role: "user", content: payloadContent }],
      model: model,
    });
    //6.获取实际消耗的tokens
    const totalTokens = completion.usage?.total_tokens || 0;

    //7.付费模型扣费(抠实际消耗token)
    if (!modelConfig.isFree && totalTokens > 0) {
      await deductbalance(totalTokens);
    }

    // 8.返回结果和消耗
    return {
      content: completion.choices[0].message.content,
      usage: { total_tokens: totalTokens }
    };
  } catch (error) {
    console.error(error);
    return {
      content: "出错",
      error: 'API_ERROR', usage: { total_tokens: 0 }
    };
  }
}
export async function generateTitle(prompt: string) {
  try {
    const completion = await openai.chat.completions.create({
      messages: [
        { role: "system", content: "你是一个总结助手。请用最简练的语言概括用户的输入，作为对话标题返回(最多15个字),不要有任何解释内容或多余标点符号。" },
        { role: "user", content: prompt }
      ],
      model: "qwen-plus",
    });
    return completion.choices[0].message.content;
  } catch (error) {
    console.error(error);
    return "";
  }
}
// Nextjs 会自动把带有这个标记的函数放在 Node.js 服务器而非浏览器中执行
export async function registerUser(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const name = formData.get("name") as string;

  if (!email || !password) {
    return { error: "邮箱和密码是必填项" };
  }

  //1.检查邮箱是否已被注册
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    return { error: "该邮箱已被注册" };
  }

  //2.密码大扫除，加密(Hash & Salt)
  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const newUser = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
      },
    });
    return { success: true };
  } catch (error) {
    console.error("落库失败", error);
    return { error: "服务器开小差了,注册失败" };
  }
}

const secretKey = process.env.JWT_SECRET;
const encodeKey = new TextEncoder().encode(secretKey);

export async function loginUser(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  if (!email || !password) {
    return { error: "请输入所有的登录信息" };
  }
  //1.验证邮箱是否存在
  const user = await prisma.user.findUnique({ where: { email } },);
  if (!user) {
    return { error: "未找到该用户,请先去注册吧" };
  }
  //2.将明文密码和刚才存在数据库中的加密后的密码进行对比
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return { error: "邮箱或密码错误" };
  }

  // ==== 重点，颁发通行证 ====
  //3.用jose库签署一份有效期长达 7 天的防篡改 token 
  const token = await new SignJWT({ userId: user.id, email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()//打上签发时间戳
    .setExpirationTime("7d")
    .sign(encodeKey);//盖上加密过的JWT_SECRET

  //4. 将token加入用户浏览器的Cookie中
  //(await cookies())的调用是最新的Next.js特性,保证服务器安全处理上下文
  const cookieStore = await cookies();
  cookieStore.set("aegis_token", token, {
    httpOnly: true,// 极其关键，防止一切XSS脚本跨站盗取Token!
    secure: process.env.NODE_ENV === 'production', //线上环境强制使用HTTPS绿标
    sameSite: 'lax',// 防止被拿去顶包发请求(CSRF)
    path: '/', //全站任何页面都能认这个token
    maxAge: 60 * 60 * 24 * 7,
  });
  return { sucess: true }
}
//1.获取或创建用户的默认会话
export async function getOrCreateSession(): Promise<string> {
  //读取自定义用户ID请求头,获取当前用户id
  const cookieStore = await cookies();
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) {
    throw new Error("未检测到用户ID,请先登录");
  }
  //查找用户已有的会话
  const existingSession = await prisma.chatSession.findFirst({
    where: { userId },
    orderBy: { updatedAt: 'desc' }
  });

  if (existingSession) {
    return existingSession.id;
  }
  //如果没有则创建新会话
  const newSession = await prisma.chatSession.create({
    data: {
      userId,
      title: "新对话"
    }
  });
  return newSession.id;
}

//2.获取用户所有会话
export async function fetchUserSessions() {
  const cookieStore = await cookies();
  const userId = cookieStore.get('aegis_user_id')?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  const REDIS_KEY = `sessions:user:${userId}`;
  //1.先去 Redis 的内存里查,查到直接 0 毫秒返回! Mysql完全不知道发生了什么
  const cachedSessions = await redis.get(REDIS_KEY);
  if (cachedSessions) {
    console.log(`[Redis] 命中会话列表缓存: ${userId}`);
    return cachedSessions as { id: string; title: string }[];
  }
  //2.如果redis没有,再去查找Mysql
  console.log(`[MySQL] 缓存未命中, 开始查库: ${userId}`);
  const sessions = await prisma.chatSession.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' }
  });
  const formattedSessions = sessions.map(s => ({ id: s.id, title: s.title }));
  await redis.set(REDIS_KEY, JSON.stringify(formattedSessions), { ex: 3600 });
  return formattedSessions;
}
//3.创建新会话
export async function createNewSession(title?: string) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  const session = await prisma.chatSession.create({
    data: {
      userId,
      title: title || "新对话"
    }
  });
  // 撕毁该用户的缓存，确保下次读取时能拿到最新数据
  await redis.del(`sessions:user:${userId}`);
  return { id: session.id, title: session.title }
}

//4.更新会话标题
export async function updateSessionTitle(sessionId: string, title: string) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");
  // 撕毁该用户的缓存，确保下次读取时能拿到最新数据
  await redis.del(`sessions:user:${userId}`);
  return await prisma.chatSession.update({
    where: { id: sessionId, userId },
    data: { title }
  });
}

//5.删除会话
export async function deleteSession(sessionId: string) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");
  // 撕毁该用户的缓存，确保下次读取时能拿到最新数据
  await redis.del(`sessions:user:${userId}`);
  return await prisma.chatSession.delete({
    where: { id: sessionId, userId }
  })
}

//=========消息管理==========
//6.按会话ID获取消息
export async function fetchMessageBySession(sessionId: string) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  const messages = await prisma.message.findMany({
    where: { chatSessionId: sessionId },
    orderBy: { createdAt: "asc" }
  });

  return messages.map(m => ({
    role: m.role as "user" | "assistant",
    content: m.content
  }));
}

//7.保存消息(需指定会话ID)
export async function saveMessage(sessionId: string, role: "user" | "assistant", content: string) {
  const cookieStore = await cookies()
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  return await prisma.message.create({
    data: { chatSessionId: sessionId, role, content }
  })
}

//退出登录
export async function logoutUser() {
  const cookieStore = await cookies();
  cookieStore.delete("aegis_token");
  cookieStore.delete("aegis_user_id");
  return { success: true };
}


//===========余额相关=============
/**
 * 获取用户当前余额
 */

export async function getBalance(): Promise<number> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { balance: true }
  })
  return user?.balance ?? 0;
}


/**
 * 扣减余额(乐观锁，防止并发)
 * 
 */

export async function deductbalance(amount: number): Promise<{
  success: boolean;
  message: string;
  newBalance?: number
}> {
  if (amount <= 0) {
    return { success: false, message: "扣费金额必须大于0" };
  }
  const cookieStore = await cookies();
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  try {
    //乐观锁:只有余额足够时才能扣款
    const result = await prisma.user.updateMany({
      where: {
        id: userId,
        balance: { gte: amount }
      },
      data: {
        balance: { decrement: amount }
      }
    });

    if (result.count === 0) {
      //扣款失败,可能是余额不足
      const currentBalance = await getBalance();
      return {
        success: false,
        message: currentBalance < amount ? "余额不足" : "扣费失败,请重试"
      };
    }

    // 获取最新余额
    const newBalance = await getBalance();
    return {
      success: true,
      message: "扣费成功",
      newBalance
    };
  } catch (error) {
    console.error("扣费失败:", error);
    return { success: false, message: "扣费失败" };
  }
}

export async function checkBalance(amount: number): Promise<{
  sufficent: boolean;
  currentBalance: number;
}> {
  const balance = await getBalance();
  return {
    sufficent: balance >= amount,
    currentBalance: balance
  };
}

//==================用户信息=================
/**
 * 获取当前用户信息
 */

export async function getUserInfo(): Promise<{
  id: string;
  email: string;
  name: string | null;
  balance: number;
  createdAt: Date;
} | null> {
  const cookieStore = await cookies();
  const userId = cookieStore.get("aegis_user_id")?.value;
  if (!userId) throw new Error("未检测到用户ID,请先登录");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      balance: true,
      createdAt: true
    }
  });
  return user;
}