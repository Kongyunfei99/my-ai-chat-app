'use client'
import React, { createContext, useContext, useEffect, useState } from "react";
import { Message } from "@/app/types";
import useChat from "@/app/hooks/useChat";
import { ChatState } from "@/app/types";
import { log } from "console";
//1.创建容器 ： 规定插线板长什么样
interface ChatContextType {
  state: ChatState;
  currentMessages: Message[];
  handleMessage: (text: string) => Promise<void>;
  createSession: () => void;
  switchSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
}
//2.初始化容器 ： 初始化插线板
export const ChatContext = createContext<ChatContextType | undefined>(undefined);

//3.定义Provider: 电源箱 负责把useChat的电供到插线板上
export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string>('');
  //从 cookie 中获取userId
  useEffect(() => {
    const cookies = document.cookie.split(';');
    const userIdCookie = cookies.find(c => c.trim().startsWith('aegis_user_id='));
    if (userIdCookie) {
      const id = userIdCookie.split('=')[1];
      setUserId(id);
      console.log('[ChatContext] 获取到 userId:', 'id');

    }
  }, [])
  const { state, currentMessages, handleMessage, createSession, switchSession, deleteSession } = useChat(userId);
  const val = {
    state: state,
    currentMessages: currentMessages,
    handleMessage: handleMessage,
    createSession: createSession,
    switchSession: switchSession,
    deleteSession: deleteSession,
  }
  return (
    <ChatContext.Provider value={val}>
      {children}
    </ChatContext.Provider>
  )
}
//4.定义自定义Hook: 专用插头(方便子组件插电)
export function useChatContext() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChatContext必须在ChatProvider内部使用");
  }
  return context
}