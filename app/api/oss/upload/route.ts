import { NextRequest, NextResponse } from "next/server";
import OSS from "ali-oss";

export async function POST(req: NextRequest) {
    try {
        const { filename, contentType } = await req.json();
        if (!filename) {
            return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
        }
        //初始化OSS客户端
        const client = new OSS({
            region: process.env.ALIYUN_OSS_REGION,
            accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID as string,
            accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET as string,
            bucket: process.env.ALIYUN_OSS_BUCKET,
        });

        //1. 为文件生成唯一的路径前缀,防止同名文件相互覆盖
        const ext = filename.split('.').pop();
        const uniqueFilename = `chat-attachments/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
        //2. 生成预签名的 PUT 上传 URL
        const url = client.signatureUrl(uniqueFilename, {
            method: 'PUT',
            expires: 3600, //通行证3600s后作废
            'Content-Type': contentType || 'application/octet-stream',
        });
        //3.计算出文件上传成功后，能在公网上访问的永久链接
        const publicUrl = `https://${process.env.ALIYUN_OSS_BUCKET}.${process.env.ALIYUN_OSS_REGION}.aliyuncs.com/${uniqueFilename}`;
        return NextResponse.json({
            uploadUrl: url, // 前端用这个URL执行PUT请求上传文件
            publicUrl: publicUrl // 前端上传成功后, 把这个URL存进数据库或发给大模型
        });
    } catch (error) {
        console.error('OSS Signture Error:', error);
        return NextResponse.json({ error: '生成OSS签名失败' }, { status: 500 });
    }
}