'use client';
import { useChatContext } from "@/context/ChatContext"
import { Plus, MessageSquareText, Settings, Trash2, Pencil, LogOut } from 'lucide-react';
import { useState } from 'react'
import { SidebarProps } from "../types";
import { X, PanelLeftClose, Menu } from 'lucide-react'
import { useRouter } from "next/navigation"
import { logoutUser } from "../actions";
export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const { state, createSession, switchSession, deleteSession } = useChatContext();
  const router = useRouter();
  const handleLogout = async () => {
    if (window.confirm("确定要退出登录吗?")) {
      await logoutUser();
      router.push("/login");
    }
  }

  return (
    <aside className={`
      h-screen bg-[#f0f4f9] border-r border-transparent flex flex-col transition-all duration-300 ease-in-out
      ${isOpen ? 'w-72 p-4' : 'w-20 p-4 items-center'}
    `}>
      {/** 1.顶部区域 */}
      <div className="p-4 flex items-center justify-between ">
        {isOpen && <h1 className="text-xl font-bold text-slate-800">Aegis Chat</h1>}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg hover:bg-slate-400"
        >
          <Menu className="w-5 h-5 text-slate-600" />
        </button>
      </div>
      {isOpen && <div className="p-4 flex flex-col gap-3">
        {/** gemini 风格的新建对话按钮 */}
        <button
          onClick={createSession}
          className="flex items-center gap-3 w-full p-3 rounded-xl bg-blue-100 text-blue-800 font-medium hover:bg-blue-200 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          New Chat
        </button>
      </div>}
      {!isOpen && <Pencil className="w-5 h-5 mt-3"></Pencil>}
      {/** 2.中部区域: Srollable 历史记录 */}
      {isOpen && (
        <div className={`flex-1 overflow-y-auto p-2 space-y-1`}>
          <h2 className="text-xs font-semibold text-slate-500 px-3 py-2  tracking-wider">
            R e n c e n t l y
          </h2>
          {/** 倒序排列 */}
          {Object.keys(state.sessions).reverse().map((id) => {
            const isActive = id === state.currentSessionId;
            const firstMsg = state.sessions[id]?.[0];
            const displatTitle = state.sessionTitles[id] || firstMsg?.content.slice(0, 15) || `会话${id.slice(0, 4)}`
            return (
              <div
                key={id}
                onClick={() => switchSession(id)}
                //关键交互类: rounded, gap, padding, text color, hover background
                className={`group flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${isActive
                  ? 'bg-blue-50 text-blue-900 font-medium'
                  : 'text-slate-700 hover:bg-slate-100'
                  }`}
              >
                <MessageSquareText className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />

                {/** 标题, 溢出时显示省略号 */}
                <span className="flex-1 truncate text-sm">
                  {displatTitle}
                </span>

                {/** 悬停时显示的动作按钮(Rename/Delete) */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation() //阻止切换回话
                      //调用重命名逻辑
                    }}
                    className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-700"

                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();//阻止切换回话
                      if (window.confirm('确定删除该对话?')) {
                        deleteSession(id);
                      }
                    }}
                    className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/** 3.底部区域: 设置 */}
      <div className="p-3 border-t border-slate-200 mt-auto">
        <div className="flex items-center gap-2">
          {isOpen && (
            <button className="flex-1 flex items-center gap-3 p-3 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors">
              <Settings className="w-5 h-5 text-slate-500" />
              Settings
            </button>
          )}
          {
            !isOpen && (
              <button className="p-3 rouned-lg text-slate-700 hover:bg-slate-100 transition-colors">
                <Settings className="w-5 h-5 text-slate-500" />
              </button>
            )
          }
          {
            isOpen && (
              <button
                onClick={handleLogout}
                className="flex-1 flex items-center gap-3 rounded-lg text-slate-700 hover:bg-red-50 hover:text-red-600 transition-colors"
              >
                <LogOut className="w-5 h-5" />
                退出登录
              </button>
            )
          }
        </div>
      </div>
    </aside>
  )
}