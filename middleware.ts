import { NextRequest, NextResponse } from "next/server"

import { jwtVerify } from 'jose'
import Head from "next/head";

const secretKey = process.env.JWT_SECRET;
const encodeKey = new TextEncoder().encode(secretKey);

//这个函数就是7X24小时的路由拦截
export async function middleware(request: NextRequest) {
    //1.从来访者的请求中，检查有没有叫"aegis_token"的令牌
    const token = request.cookies.get("aegis_token")?.value;

    //2.拿到来访者想去的页面路径
    const { pathname } = request.nextUrl;

    //3.如果是注册或登录页面,直接放行
    if (pathname.startsWith("/login") || pathname.startsWith("/register")) {
        return NextResponse.next();
    }
    // 4. 对于其他所有页面（比如聊天主页 "/"），必须验证令牌
    if (!token) {
        return NextResponse.redirect(new URL("/login", request.url));
    }
    // 5. 有令牌也不能掉以轻心，必须验证它是不是伪造的或者过期的
    try {
        const { payload } = await jwtVerify(token, encodeKey);
        // const requestHeader = new Headers(request.headers);
        // //把用户id写入自定义请求头，后面所有API/Server Action都能直接拿到
        // requestHeader.set("x-user-id", String(payload.userId));
        const response = NextResponse.next();
        //设置一个可被前端读取的cookie
        // const response = NextResponse.next({
        //     request: {
        //         headers: requestHeader,
        //     },
        // });
        response.cookies.set("aegis_user_id", String(payload.userId), {
            httpOnly: false,//前端可读取
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 24 * 7,
        })
        return response; //验证通过,放行
    } catch (error) {
        //令牌非法或已过期
        return NextResponse.redirect(new URL("/login", request.url));
    }
}

// 告诉 Next.js：保安只负责巡逻以下路径，不要管静态资源和 API
export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|api).*)",
    ],
}

