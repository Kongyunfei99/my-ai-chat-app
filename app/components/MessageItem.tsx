import { Message } from "../types";
import MessageRenderer from "./MessageRenderer";
export default function MessageItem({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`rounded-2xl px-4 py-2 ${isUser ? 'bg-blue-600 text-white' : 'bg-white border border-gray-100 shadow-sm'
        }`}>
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <MessageRenderer content={message.content} />
        )}
      </div>
    </div>
  );
}