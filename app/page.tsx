'use client'

import ChatInput from "./components/ChatInput";
import MessageList from "./components/MessageList";
import { useChatContext } from "@/context/ChatContext";
import Sidebar from "./components/Sidebar";
import { useState } from "react";
export default function Home() {
  const { state, handleMessage } = useChatContext();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <main className="flex h-screen  bg-gray-50">
      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />
      <div className="flex-1 vertical h-screen flex flex-col h-full bg-white">
        {/**顶部标题栏 */}
        <div className="bg-blue-600 p-4 text-white text-center font-bold">
          Aegis Flow - AI 任务编排器
        </div>
        {/**聊天记录展示区 */}
        <MessageList />
        {/** AI 正在思考时的动画 */}
        {state.isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 p-3 rounded-lg animate-pulse text-gray-400">
              AI 正在思考并编排任务...
            </div>
          </div>
        )}
        <div className="p-4 border-t">
          <ChatInput onSend={handleMessage} disabled={state.isLoading} />
        </div>
      </div>
      {/**底部输入框区 */}

      {/**清空聊天按钮 */}

    </main>
  );
}