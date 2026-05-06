import { useRef, useEffect } from "react"
import MessageItem from "./MessageItem"
import { useChatContext } from "@/context/ChatContext";
export default function MessageList() {
  const messagesEndRef = useRef<HTMLInputElement>(null);
  const { currentMessages } = useChatContext();
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages])
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {currentMessages.length === 0 && (
        <p className="text-center text-gray-300 mt-20">
          还没开始对话，试着下达一个指令吧！
        </p>
      )}
      {currentMessages.map((message, index) => (
        <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <MessageItem message={message} />
        </div>
      ))}
      <div ref={messagesEndRef}></div>
    </div>
  );

}