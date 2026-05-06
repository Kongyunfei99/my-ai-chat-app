import { NextRequest, NextResponse } from "next/server";
import { alipaySdk } from "@/app/Lib/alipay";
import { prisma } from '@/lib/prisma'
import { cookies } from "next/headers";


//创建支付订单
export async function POST(request: NextRequest) {
    try {
        const { amount, tokens } = await request.json();

        //获取当前用户
        const cookieStore = await cookies();
        const userId = cookieStore.get("aegis_user_id")?.value;
        if (!userId) {
            return NextResponse.json({ error: "请先登录" }, { status: 401 });
        }

        //生成订单号
        const orderNo = `RECHARGE_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        //先创建支付订单
        await prisma.payment.create({
            data: {
                userId,
                amount: amount * 100,//元转分
                tokenAmount: tokens,
                payMethod: 'alipay',
                status: 'pending',
                orderNo
            }
        });

        // 构建业务参数 - 注意：bizContent 放在 method 之前
        const bizContent = {
            outTradeNo: orderNo,
            totalAmount: String(amount),
            subject: `充值${tokens}积分`,
            productCode: 'FAST_INSTANT_TRADE_PAY',
        };

        // 使用 pageExecute 生成支付链接（不发送请求，直接返回签名后的 URL）
        const payUrl = alipaySdk.pageExecute(
            'alipay.trade.page.pay',
            'GET',
            { bizContent }
        );

        return NextResponse.json({
            success: true,
            payUrl,
            orderNo
        });
    } catch (error: any) {
        console.error('创建订单失败:', error);
        return NextResponse.json({
            error: '创建订单失败',
            detail: error?.message || String(error)
        }, { status: 500 });
    }
}
