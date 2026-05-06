"use client";

import { motion } from "framer-motion";
interface PeekabooProps {
    passwordFocused: boolean;
    emailLength: number;
}

export default function PeekabooProps({ passwordFocused, emailLength }: PeekabooProps) {
    //1. 眼珠的跟随逻辑，将输入框长度换算成眼珠X轴移动的距离
    const maxMove = 10;
    //控制眼神不要越界，最大往左往右挪动10的距离
    const eyeMove = Math.min(Math.max((emailLength * 0.8) - 5, -maxMove), maxMove);

    return (
        <div className="w-64 h-64 flex justify-center items-center relative">
            <svg width="220" height="220" viewBox="0 0 200 200" className="overflow-hidden">
                <line x1="100" y1="40" x2="100" y2="10" stroke="#94a3b8" strokeWidth="4" />
                <circle cx='100' cy='10' r='6' fill="#ef4444" className="animate-pulse" />
                <rect x="55" y="60" width="90" height="50" rx='16' fill="#0f172a" />

                {/** 通过motion控制 opacity 渐隐，捂眼睛时顺便把发光的眼睛熄灭*/}
                <motion.g animate={{ opacity: passwordFocused ? 0 : 1 }}>
                    {/* 左眼圈 */}
                    <circle cx="75" cy="85" r="10" fill="#38bdf8" />
                    <motion.circle
                        cx="80" cy="85" r="5" fill="#ffffff"
                        animate={{ x: passwordFocused ? 0 : eyeMove }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    />
                    <circle cx="125" cy="85" r="10" fill="#38bdf8" /> {/* 右眼圈 */}
                    <motion.circle
                        cx="130" cy="85" r="5" fill="#ffffff" /* 右眼珠 */
                        animate={{ x: passwordFocused ? 0 : eyeMove }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    />
                </motion.g>
                {/* ====== 躲猫猫机机械臂 ====== */}
                {/* 左手：正常情况自然下垂(y:140)，输入密码时飞上来捂眼并且旋转 */}
                <motion.g
                    initial={{ x: 20, y: 140, rotate: 0 }}
                    animate={{
                        x: passwordFocused ? 60 : 20,
                        y: passwordFocused ? 72 : 140,
                        rotate: passwordFocused ? 45 : 0
                    }}
                    transition={{ type: "spring", stiffness: 200, damping: 15 }}
                >
                    <rect width="24" height="60" rx="12" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                </motion.g>

                {/* 右手 */}
                <motion.g
                    initial={{ x: 155, y: 140, rotate: 0 }}
                    animate={{
                        x: passwordFocused ? 115 : 155,
                        y: passwordFocused ? 72 : 140,
                        rotate: passwordFocused ? -45 : 0
                    }}
                    transition={{ type: "spring", stiffness: 200, damping: 15 }}
                >
                    <rect width="24" height="60" rx="12" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                </motion.g>


            </svg>
        </div>
    )
}