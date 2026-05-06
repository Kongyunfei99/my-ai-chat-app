import { NextRequest, NextResponse } from "next/server";
import alipaySdk from "@/app/Lib/alipay";
import { prisma } from "@/lib/prisma";

//支付宝异步通知回调
export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const params = Object.fromEntries(formData);

        //验签
        const signVerify = alipaySdk.checkNotifySign(params);
        if (!signVerify) {
            return NextResponse.json({ code: "FAIL", msg: '签名验证失败' });
        }

        const { out_trade_no, trade_status, total_amount } = params;

        if (trade_status === 'TRADE_SUCCESS' || trade_status === 'TRADE_FINISHED') {
            //1. 更新订单状态
            const payment = await prisma.payment.update({
                where: { orderNo: out_trade_no as string },
                data: { status: 'completed' }
            });

            //2. 增加用户余额
            await prisma.user.update({
                where: { id: payment.userId },
                data: { balance: { increment: payment.tokenAmount } }
            })

            return NextResponse.json({ code: 'SUCCESS', msg: '处理成功' });
        }
    } catch (error) {
        console.error('支付回调处理失败', error);
        return NextResponse.json({ code: 'FAIL', msg: '处理失败' });
    }
}