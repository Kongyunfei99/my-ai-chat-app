'use client';

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Coins, CreditCard, History, User, ArrowLeft } from 'lucide-react';
import { getUserInfo, getBalance } from "../../actions";
import Link from 'next/link';
import { UserInfo } from "../../types";

export default function ProfilePage() {
    const [user, setUser] = useState<UserInfo | null>(null);
    const [loading, setLoading] = useState(true);
    const [balance, setBalance] = useState(0);
    const router = useRouter();

    useEffect(() => {
        const fetchData = async () => {
            try {
                const userInfo = await getUserInfo();
                if (userInfo) {
                    setUser(userInfo);
                    setBalance(userInfo.balance);
                }
            } catch (error) {
                console.error('获取用户信息失败', error);
                router.push('/login');
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [router])

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-gray-500">Loading...</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex-col items-center justify-center bg-gray-50">
            {/* 顶部导航 */}
            <header className="bg-white shadow-sm">
                <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
                    <Link
                        href="/"
                        className="p-2 hover:bg0gray-100 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5 text-gray-800"></ArrowLeft>
                        <h1 className="text-xl font-bold text-gray-800">个人中心</h1>
                    </Link>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
                {/* 余额卡片 */}
                <div className="bg-linear-to-r from-blue-300 to-blue-600 rounded-2xl p-6 text-white shadow-lg">
                    <div className="flex items-center gap-2 justify-between">
                        <div>
                            <p className="text-blue-100 text-sm mb-1">当前余额</p>
                            <div className="flex items-baseline gap-2">
                                <span className="text-4xl font-bold">{balance}</span>
                                <span className="text-blue-100">tokens</span>
                            </div>
                        </div>
                        <div className="bg-transparent p-4 rounded-xl">
                            <Coins className="w-10 h-10"></Coins>
                        </div>
                    </div>
                    <div className="mt-6">
                        <Link
                            href="/recharge"
                            className="inline-flex items-center gap-2 bg-white text-blue-600 pex-6 py-3 rounded-xl font-medium hover:bg-blue-50 transition-colors"
                        >
                            <CreditCard className="w-5 h-5"></CreditCard>
                            立即充值
                        </Link>
                    </div>
                </div>
                {/* 用户信息 */}
                <div className="bg-white rounded-2xl shadow-sm p-6">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <User className="w-5 h-5 text-gray-500"></User>
                        账户信息
                    </h2>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center py-2 border-b border-gary-100">
                            <span className="text-gray-500">用户名</span>
                            <span className="text-gray-800 font-medium">{user?.name || '未设置'}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b gap-2 border-gray-100">
                            <span className="text-gray-500">邮箱</span>
                            <span className="text-gray-800">{user?.email}</span>
                        </div>
                        <div className="flex justify-between items-center py-2">
                            <span className="text-gray-500">注册时间</span>
                            <span className="text-gray-800">
                                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('zh-CN') : '-'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* 充值记录入口 */}
                <Link
                    href="/recharge/history"
                    className="block bg-white rounded-2xl shadow-sm p-6 hover:shadow-md transition-shadow"
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <History className="w-6 h-6 text-orange-600"></History>
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-800">充值记录</h3>
                            <p className="text-sm text-gray-500">查看历史充值订单</p>
                        </div>
                        <ArrowLeft className="w-5 h-5 text-gray-400 rotate-180"></ArrowLeft>
                    </div>
                </Link>
            </main>
        </div>
    )
}