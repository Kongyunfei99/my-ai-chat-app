"use client"

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { registerUser } from '@/app/actions';
import { Eye, EyeOff } from 'lucide-react'
export default function RegisterPage() {
    const [error, setError] = useState<string>("");
    const [isLoading, setLoading] = useState(false);
    const router = useRouter();
    const [showPassword, setShowPassword] = useState(false);
    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const result = await registerUser(formData);
        setLoading(true);
        setError("");
        if (result.error) {
            setError(result.error);
        } else {
            router.push("/login")
        }
        setLoading(false);
    }
    return (
        <div className='w-full h-screen bg-[#e0e5ec] flex flex-col items-center justify-center'>
            <form onSubmit={handleSubmit} className='w-1/3 h-1/2 flex flex-col items-center justify-evenly bg-[#e0e5ec] rounded-2xl shadow-[10px_10px_20px_#a3b1c6,-10px_-10px_20px_#ffffff]'>
                <div className='flex items-center w-3/4 bg-[#e0e5ec] shadow-[inset_6px_6px_10px_#a3b1c6,inset_-6px_-6px_10px_#ffffff] rounded-2xl'>
                    <div className=' translate-x-[10px]'>👤</div>
                    <input
                        type="email"
                        name="email"
                        id="email"
                        required
                        className='h-[50px] w-full outline-none ml-[20px]'
                        placeholder='@email'
                    />
                </div>
                <div className='flex items-center w-3/4 bg-[#e0e5ec] shadow-[inset_6px_6px_10px_#a3b1c6,inset_-6px_-6px_10px_#ffffff] rounded-2xl'>
                    <div className='translate-x-[10px]'>🔒</div>
                    <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        id="password"
                        required
                        pattern='^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*?&._-]{8,}$'
                        title='密码必须至少包含8个字符,且必须搭配字母与数字'
                        className='h-[50px] w-full outline-none ml-[20px]'
                        placeholder='@password'
                    />
                    <button
                        type="button"//如果是在表单中的按钮，一定设置type为button，后则会引起表单提交的事件
                        onClick={() => setShowPassword(!showPassword)}
                        className='text-slate-500 hover:text-slate-800 hover:cursor-pointer transition-colors'
                    >
                        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                </div>
                <button
                    type='submit'
                    className='w-1/4 h-[40px] bg-[#e0e5ec] shadow-[inset_4px_4px_6px_#a3b1c6,inset_-4px_-4px_6px_#a3b1c6] rounded-2xl font-bold transition-transform duration-150 active:scale-95 hover:cursor-pointer'
                >
                    Sign Up
                </button>

            </form>

        </div>
    )
}