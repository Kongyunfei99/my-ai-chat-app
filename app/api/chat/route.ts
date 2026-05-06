import { NextRequest } from "next/server";
import OpenAI from "openai";
import { checkBalance, deductbalance } from "@/app/actions";
import { MODEL_CONFIG } from "../../types"
import { Pinecone } from "@pinecone-database/pinecone";
import { redis } from "@/lib/redis";
import { cookies } from "next/headers";
import { streamText, tool, stepCountIs, convertToModelMessages } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAlibaba } from '@ai-sdk/alibaba'
import { z } from 'zod';
const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });
const pineconeIndex = pinecone.index('yunfei-rag-index');
const openai = new OpenAI({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY
});
const alibaba = createAlibaba({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY
})

export async function POST(req: NextRequest) {
    //=======================
    //核心架构： Redis 高并发限流(Rate Limiting)
    //==================
    //1.尝试从 Cookie 中获取当前登录用户的 ID
    const cookieStore = cookies();
    const finalUserId = (await cookieStore).get('aegis_user_id')?.value || 'anonymous';
    //2. 规则，限制该用户每分钟最多只能发送5条消息
    const RATE_LIMIT_KEY = `rate_limit:user:${finalUserId}`;
    const MAX_REQUESTS_PER_MINUTE = 5;
    //3. 让Redis中的计数器+1(原子操作)
    const requestCount = await redis.incr(RATE_LIMIT_KEY);
    //4. 如果是第一条消息,给这个计数器设一个60s的寿命
    if (requestCount === 1) {
        await redis.expire(RATE_LIMIT_KEY, 60);
    }
    // 5. 如果超限了，直接无情拦截并返回给前端！
    if (requestCount > MAX_REQUESTS_PER_MINUTE) {
        console.warn(`[Redis防护] 用户 ${finalUserId} 触发限流！(已请求 ${requestCount} 次)`);
        return new Response(
            "⚠️ 您发消息的手速太快啦！系统的 Redis 并发防护盾已触发，请休息一分钟后再试。",
            { status: 429 }
        );
    }
    try {
        const { text, files, model, history } = await req.json();
        const modelConfig = MODEL_CONFIG[model as keyof typeof MODEL_CONFIG] || MODEL_CONFIG['qwen-turbo'];
        //1.余额拦截
        if (false) {
            const balanceCheck = await checkBalance(1);
            if (!balanceCheck.sufficent) {
                return new Response(JSON.stringify({ error: 'INSUFFICIENT_BALANCE' }), { status: 403 });
            }
        }

        //核心逻辑 2：RAG 检索增强
        //RAG向量增强
        let ragContext = "";
        if (text.trim()) {
            //第一步. 将用户的问题变为向量
            const embeddingResponse = await openai.embeddings.create({
                model: "text-embedding-v2",
                input: text.trim(),
            });
            const questionEmbedding = embeddingResponse.data[0].embedding;

            //第二步. 拿着问题的向量,去 Pinecone 搜最相关的3段原文
            const searchResults = await pineconeIndex.query({
                vector: questionEmbedding,
                topK: 3,
                includeMetadata: true, //要求将它存的 metadata 原文取回来
            });

            //第三步, 把查到的资料拼成一大段话
            if (searchResults.matches && searchResults.matches.length > 0) {
                ragContext = searchResults.matches
                    .map(match => match.metadata?.text)
                    .join('\n\n');
            }
        }
        //核心逻辑3: 拼接最终发送给AI的消息
        const messagesToSend: any[] = [];
        //先把之前的聊天记录，原封不动地塞进数组中
        if (history && history.length > 0) {
            history.forEach((msg: any) => {
                if (msg.content)
                    messagesToSend.push({
                        role: msg.role,
                        content: msg.content
                    });
            })
        }
        const payloadContent: any[] = [];
        if (text.trim()) {
            //如果查到了资料,作为背景知识提供给AI,但不限制AI使用工具
            const finalPrompt = ragContext
                ? `以下是一些可能相关的【背景资料】，供你参考（不必严格局限于此）。如果问题需要调用工具（如查询实时天气等），请优先使用工具获取最新数据。\n\n【背景资料】:\n${ragContext}\n\n【我的问题】:${text}`
                : text.trim();
            payloadContent.push({ type: "text", text: finalPrompt });
        }
        if (files && files.length > 0) {
            for (const f of files) {
                //1. 图片类型, 原样传给支持视觉的大模型
                if (f.type.startsWith("image/")) {
                    payloadContent.push({ type: 'image', image: f.dataUrl });
                } else {
                    //2. 判断是否属于纯文本
                    //可以通过 MIME type 判断
                    const isTextBased = f.type.startsWith("text/") ||
                        f.type === 'application/json' ||
                        f.name.match(/\.(md|csv|json|xml|js|jsx|ts|tsx|py|java|c|cpp|html|css)$/i);
                    if (isTextBased) {
                        try {
                            const fileRes = await fetch(f.dataUrl);
                            const fileText = await fileRes.text();
                            payloadContent.push({ type: "text", text: `\n[文档 ${f.name} 的内容如下]:\n${fileText}\n` });
                        } catch (error) {
                            console.error(`读取纯文本文件 ${f.name} 失败`, error);
                            payloadContent.push({ type: "text", text: `\n[文档 ${f.name} 读取失败]` });
                        }
                    } else {
                        //拦截 PDF, Word等二进制复杂文件
                        const fallbackMsg = `\n[系统提示：用户上传了二进制文件 ${f.name}，但当前系统尚未安装 PDF/Word 解析器，无法读取内容。请你礼貌地向用户解释，并建议他们复制文本内容发给你。]`;
                        payloadContent.push({ type: "text", text: fallbackMsg });
                    }
                }
            }
        }
        //把当前的新问题，作为最后一条消息，追加进数组
        messagesToSend.push({ role: 'user', content: payloadContent });
        //3. 使用Vercel AI SDK 的 streamText, 引入 Agent 智能体架构
        console.log('[DEBUG] 开始调用 streamText, model=qwen-plus, messages数量:', messagesToSend.length);
        const result = streamText({
            model: alibaba('qwen-plus'),
            messages: messagesToSend as any,

            // 核心, 赋予AI工具库
            tools: {
                get_weather: tool({
                    description: '获取指定城市的天气情况',
                    inputSchema: z.object({
                        location: z.string().describe('城市名称,例如: 北京,上海'),
                    }),
                    // @ts-ignore
                    execute: async ({ location }) => {
                        console.log(`[Agent] AI 正在唤起 Node.js 后端查天气: ${location}`);
                        //第一步：获取城市 locationId
                        const geoRes = await fetch(
                            `https://geoapi.qweather.com/v2/city/lookup?location=${encodeURIComponent(location)}&key=${process.env.QWEATHER_API_KEY}`
                        );
                        const geoData = await geoRes.json();
                        if (!geoData.location?.length) return `未能找到城市: ${location}`;
                        const locationId = geoData.location[0].id;
                        //第二步: 查实时天气
                        const weatherRes = await fetch(
                            `https://devapi.qweather.com/v7/weather/now?location=${locationId}&key=${process.env.QWEATHER_API_KEY}`
                        );
                        const weatherData = await weatherRes.json();
                        const now = weatherData.now;
                        // ⚠️ DashScope tool_result 必须返回字符串，不能是对象
                        return `${location}当前天气：${now.text}，气温 ${now.temp}°C,体感 ${now.feelsLike}°C,湿度 ${now.humidity}%,风速 ${now.windSpeed} km/h`;
                    },
                })
            },
            stopWhen: stepCountIs(5),
            onError: ({ error }) => {
                console.error('[DEBUG] ===== streamText API 错误详情 =====');
                console.error('[DEBUG] error:', JSON.stringify(error, null, 2));
                console.error('[DEBUG] =====================================');
            },
            onFinish: async ({ usage, text, finishReason }) => {
                console.log('[DEBUG] onFinish 触发! finishReason:', finishReason, '| text长度:', text?.length, '| tokens:', usage?.totalTokens);
                if (!modelConfig.isFree) {
                    const totalTokens = usage.totalTokens || 0;
                    if (totalTokens > 0) {
                        await deductbalance(totalTokens);
                    }
                }
            }
        });
        console.log('[DEBUG] streamText 对象已创建, 开始构造 ReadableStream...');
        // 将 AI SDK 的 textStream 转成前端 decoder 能直接读的纯文本字节流
        const encoder = new TextEncoder();
        const readableStream = new ReadableStream({
            async start(controller) {
                try {
                    for await (const chunk of result.textStream) {
                        controller.enqueue(encoder.encode(chunk));
                    }
                } catch (err) {
                    console.error('[DEBUG] textStream 迭代出错:', err);
                    controller.enqueue(encoder.encode('\n[AI生成中断]'));
                } finally {
                    controller.close();
                }
            }
        });
        return new Response(readableStream, {
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': 'no-cache',
            }
        });
        //3.开启OpenAI的流模式 (stream: true)
        // const response = await openai.chat.completions.create({
        //     model: 'qwen3.6-plus',
        //     messages: messagesToSend,
        //     stream: true,
        //     stream_options: { include_usage: true } //关键！ 要求AI再发完最后一个字时，附加上消耗了多少Token
        // });

        // //4.将AI的响应包装成一个Web标准的 ReadableStream 发给前端
        // const encoder = new TextEncoder();
        // const stream = new ReadableStream({
        //     async start(controller) {
        //         try {
        //             for await (const chunk of response) {
        //                 //解析出每一个字
        //                 const content = chunk.choices[0]?.delta?.content || "";
        //                 if (content) {
        //                     controller.enqueue(encoder.encode(content)); //把这一个字推给前端
        //                 }
        //                 //如果遇到了Token消耗说明(通常在流的最后面)
        //                 if (chunk.usage && !modelConfig.isFree) {
        //                     const totalTokens = chunk.usage.total_tokens || 0;
        //                     if (totalTokens > 0) {
        //                         await deductbalance(totalTokens);//扣费
        //                     }
        //                 }
        //             }
        //         } catch (err) {
        //             controller.enqueue(encoder.encode("\n[AI生成中断]"));
        //         } finally {
        //             controller.close(); //结束传输
        //         }
        //     }
        // });

        // //告诉浏览器,这是源源不断的数据流
        // return new Response(stream, {
        //     headers: {
        //         'Content-Type': 'text/plain; charset=utf-8',
        //         'Cache-Control': 'no-cache',
        //     },
        // });

    } catch (error) {
        console.error("API CRASH:", error);
        return new Response(JSON.stringify({ error: 'API_ERROR' }), { status: 500 });
    }
}