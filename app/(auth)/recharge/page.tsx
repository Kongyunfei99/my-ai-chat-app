'use client'

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Coins, CreditCard, Smartphone, ArrowLeft, Check } from 'lucide-react'
import { getBalance } from "@/app/actions"

import { Package } from "@/app/types"

const PACKAGES: Package[] = [
    { id: '10', amount: 10, tokens: 1000, bonus: 0, label: '基础套餐' },
    { id: '50', amount: 50, tokens: 5000, bonus: 500, label: '推荐套餐', popular: true },
    { id: '100', amount: 100, tokens: 10000, bonus: 2000, label: '超值套餐' },
]

export default function RechargePage() {
    const router = useRouter();
    const [balance, setBalance] = useState<number>(0);
    const [selectedPackage, setSelectedPackage] = useState<Package>(PACKAGES[1]);
    const [payMethod, setPayMethod] = useState<'alipay' | 'wechat'>('alipay');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        getBalance().then(setBalance).catch(console.error);
    }, []);

    const handleRecharge = async () => {
        if (payMethod !== 'alipay') {
            alert('目前仅支持支付宝沙箱测试');
            return;
        }
        setLoading(true);
        try {
            const response = await fetch('/api/alipay/trade', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: selectedPackage.amount,
                    tokens: selectedPackage.tokens + selectedPackage.bonus
                })
            });

            const data = await response.json();
            if (data.success) {
                //跳转到支付宝支付界面
                window.location.href = data.payUrl;
            } else {
                alert(data.error || '订单创建失败');
            }
        } catch (error) {
            console.error('充值失败:', error);
            alert('充值失败,请重试');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100">
            {/* Header */}
            <div className="bg-white shadow-sm">
                <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="text-xl font-semibold text-gray-800"></ArrowLeft>
                    </button>
                    <h1 className="text-xl font-semibold text-gray-700">充值中心</h1>
                </div>
            </div>

            <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
                {/* Balance Card */}
                <div className="bg-linear-to-r from-indigo-200 to-purple-200 rounded-2xl text-white shadow-lg">
                    <p className="text-white text-sm">当前余额</p>
                    <p className="text-3xl font-bold mt-1 flex items-center gap-2">
                        <Coins className="w-8 h-8"></Coins>
                        {balance.toLocaleString()}积分
                    </p>
                </div>
                {/*Package Selection*/}
                <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">选择套餐</h2>
                    <div className="grid grid-cols-3 gap-3">
                        {PACKAGES.map((pkg) => (
                            <button
                                key={pkg.id}
                                onClick={() => setSelectedPackage(pkg)}
                                className={`relative p-4 rounded-xl border-2 transition-all ${selectedPackage.id === pkg.id
                                    ? 'border-indigo-500 bg-indigo-50'
                                    : 'border-gray-100 hover: border-gray-600'
                                    }`}
                            >
                                {pkg.popular && (
                                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-linear-to-r from-pink-500 to-rose-500 text-white text-xs px-2 py-0.5 rounded-full">
                                        最受欢迎
                                    </span>
                                )}
                                <p className="text-sm text-gray-500">{pkg.label}</p>
                                <p className="text-2xl font-bold text-gray-800 mt-1">{pkg.amount}元</p>
                                <p className="text-sm text-indigo-600 mt-1">{pkg.tokens.toLocaleString()}积分</p>
                                {pkg.bonus > 0 && (
                                    <p className="text-xs text-screen-600 mt-1">赠送 {pkg.bonus.toLocaleString()}</p>
                                )}
                                {selectedPackage.id === pkg.id && (
                                    <div className="absolute top-2 right-2">
                                        <Check className="w-4 h-4 text-indigo-500"></Check>
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Payment Method */}
                <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-800 mg-4">支付方式</h2>
                    <div className="space-y-3">
                        <button
                            onClick={() => setPayMethod('alipay')}
                            className={`w-full p-4 rounded-xl border-2 flex items-center gap-4 transition-all ${payMethod === 'alipay'
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-300 hover:border-gray-800'
                                }`}
                        >
                            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                                <CreditCard className="w-5 h-5 text-white"></CreditCard>
                            </div>
                            <div className="text-left flex-1">
                                <p className="font-medium text-gray-800">支付宝</p>
                                <p className="text-sm text-gray-500">沙箱测试环境</p>
                            </div>
                            {payMethod === 'alipay' && (
                                <Check className="w-5 h-5 text-blue-500" />
                            )}
                        </button>
                        <button
                            onClick={() => setPayMethod('wechat')}
                            disabled
                            className="w-full p-4 rounded-xl border-2 flex items-center gap-4 transition-all opacity-50 cursor-not-allowed"
                        >
                            <div className="w-10 h-10 bg-gray-400 rounded-lg flex items-center justify-center">
                                <Smartphone className="w-5 h-5 text-white" />
                            </div>
                            <div className="text-left flex-1">
                                <p className="font-medium text-gray-800">微信支付</p>
                                <p className="text-sm text-gray-400">需要商户资质</p>
                            </div>
                        </button>
                    </div>
                </div>
                {/* Order Summary */}
                <div className="bg-white rounded-2xl p-6 shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-800 mb-4">订单详情</h2>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between text-gray-600">
                            <span>充值金额</span>
                            <span>￥{selectedPackage.amount}</span>
                        </div>
                        <div className="flex justify-between text-green-600">
                            <span>获得积分</span>
                            <span>{(selectedPackage.tokens + selectedPackage.bonus).toLocaleString()}</span>
                        </div>
                        {selectedPackage.bonus > 0 && (
                            <div className="flex justify-between text-green-600">
                                <span>优惠赠送</span>
                                <span>+{selectedPackage.bonus.toLocaleString()}</span>
                            </div>
                        )}
                        <div className="border-t pt-3 flex justify-between font-semibold text-gray-800">
                            <span>支付金额</span>
                            <span className="text-xl text-indigo-600">￥{selectedPackage.amount}</span>
                        </div>
                    </div>
                </div>
                {/* Pay Button */}
                <button
                    onClick={handleRecharge}
                    disabled={loading}
                    className="w-full py-4 bg-linear-to-r from-indigo-500 to-purple-600 text-white font-semibold rounded-xl hover:shadow-xl transition-all disabled:opacity-50"
                >
                    {loading ? '跳转支付中...' : `立即支付 ￥${selectedPackage.amount}`}
                </button>

                {/* Sandbox Notice */}
                <p className="text-center text-xs text-gray-400">
                    支付宝沙箱环境 · 使用沙箱版支付宝 APP 扫码支付
                </p>
            </div>
        </div>
    )
}