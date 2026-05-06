"use client";
import PeekabooRobot from "../../components/PeekabooRobot";
import { useState } from "react";
import { useRouter } from "next/navigation"
import { loginUser } from "@/app/actions";
import Link from "next/link"; //用于页面跳转

export default function LoginPage() {
    const router = useRouter();
    const [error, setError] = useState<string>("");
    const [loading, setLoading] = useState(false);
    const [passwordFocused, setPasswordFocused] = useState(false);
    const [emailLength, setEmailLength] = useState(0);

    //手写一个提交拦截函数,来调用后端的 Server Action
    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        const formData = new FormData(e.currentTarget);
        const result = await loginUser(formData);

        if (result.error) {
            setError(result.error);
        } else {
            //登录成功，由于cookie已经设置，直接指挥前端去打开主页面
            router.push("/");
        }
        setLoading(false);
    };

    return (
        <div className="flex h-screen w-full bg-slate-200">
            {/*左侧界面*/}
            <div className="hidden lg:flex w-1/2 bg-linear-to-br from-indigo-100 via-purple-600 to-blue-900 justify-center items-center relative overflow-hidden">
                <div className="absloute inset-0 bg-black/20">
                    <div className="z-10 text-white p-12 max-w-lg">
                        <PeekabooRobot passwordFocused={passwordFocused} emailLength={emailLength} />
                    </div>
                </div>
            </div>

            {/** 右侧 */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
                <div className="w-full max-w-sm space-y-8 bg-white p-10 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100">
                    <div>
                        <h2 className="text-3xl font-extrabold text-slate-800 tracking-tight">
                            登陆账户
                        </h2>
                        <p className="mt-2 text-sm text-slate-500">
                            还没有账号?(" ")
                            <Link
                                href="/register"
                                className="font-semibold text-blue-600 hover:text-blue-500 hover:underline transition-all"
                            >
                                立即注册
                            </Link>
                        </p>
                    </div>
                    <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
                        <div className="space-y-5">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">
                                    邮箱地址
                                </label>
                                <input
                                    name="email"
                                    type="email"
                                    required
                                    onChange={(e) => setEmailLength(e.target.value.length)}
                                    onFocus={() => setPasswordFocused(false)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-400"
                                    placeholder="you@example.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">
                                    登录密码
                                </label>
                                <input
                                    name="password"
                                    type="password"
                                    required
                                    onFocus={() => setPasswordFocused(true)}
                                    onBlur={() => setPasswordFocused(false)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-400"
                                    placeholder="••••••••"
                                />
                            </div>
                        </div>
                        {/* 如果你后端返回了报错（比如密码不对），在这里优美地显示出来 */}
                        {error && (
                            <div className="text-red-500 text-sm font-medium bg-red-50 px-4 py-3 rounded-lg border border-red-100">
                                ⚠️ {error}
                            </div>
                        )}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full flex justify-center py-3.5 px-4 rounded-xl text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md active:scale-95"
                        >
                            {loading ? "验证中..." : "进入系统"}
                        </button>
                    </form>
                </div>

            </div>
        </div>
    )
}