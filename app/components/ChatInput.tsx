'use client';

import { useState } from "react";
import { useRef } from "react";
import { useEffect } from "react";
import { Paperclip, X, ChevronDown, Sparkles, Coins, Mic, MicOff } from "lucide-react";
import { Attachment } from "../types";
interface ChatInputProps {
  onSend: (text: string, files: Attachment[], model: string) => void;
  disabled: boolean;
}
const MODEL_CONFIG = {
  'qwen-turbo': { name: '通义千言 Turbo', isFree: true },
  'qwen-plus': { name: '通义千言 Plus', isFree: false },
  'qwen-max': { name: '通义千言 Max', isFree: false },
}
export default function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selectedModel, setSelectedModel] = useState('qwen-plus');
  const [isModelOpen, setIsModelOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);

  //点击外部关闭模型选择框
  useEffect(() => {
    if (!isModelOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) {
        setIsModelOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isModelOpen]);
  //处理文件选中，转换为Base64
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);

    for (const file of files) {
      try {
        const actualContentType = file.type || 'application/octet-stream';
        const sigRes = await fetch('/api/oss/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: file.name, contentType: actualContentType })
        });
        if (!sigRes.ok) throw new Error('获取阿里云通行证失败');
        const { uploadUrl, publicUrl } = await sigRes.json();
        const uploadRes = await fetch(uploadUrl, {
          method: 'PUT',
          body: file,
          headers: {
            'Content-Type': actualContentType
          }
        })
        if (!uploadRes.ok) throw new Error('上传到 OSS 失败');
        //把公网链接存进列表
        setAttachments(prev => [...prev, {
          name: file.name,
          type: file.type,
          dataUrl: publicUrl
        }]);
      } catch (error) {
        console.error('上传文件失败:');
        alert(`文件 ${file.name} 上传失败，请按 F12 检查控制台或阿里云的跨域(CORS)配置！`);
      }
    }
    e.target.value = ''; //清空input值，方便下次选同样名字的文件也能触发
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== indexToRemove));
  };

  const [text, setText] = useState('');
  //===============
  //语音输入核心逻辑
  //===============
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);
  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }
    // 检查当前浏览器是否支持Web Speech API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('抱歉，您的浏览器不支持语音输入功能。建议使用最新的 Chrome 或 Edge 浏览器。');
      return;
    }

    //初始化收音机
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;// 允许用户停顿
    recognition.interimResults = false; // 只拿最终确定的识别结果,不要中间过程的字

    recognition.onstart = () => {
      setIsRecording(true);
    };

    //语音出结果后，将转化的文字塞进输入框中
    recognition.onresult = (event: any) => {
      let newTranscript = '';
      //因为是连续监听，所以要从最新的一段开始提取
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          newTranscript += event.results[i][0].transcript;
        }
      }
      if (newTranscript) {
        setText(prev => prev + newTranscript);
      }
    };
    recognition.onerror = (event: any) => {
      console.error('语音识别错误', event.error);
    }
    recognition.onend = () => {
      setIsRecording(false);
    }
    recognitionRef.current = recognition;
    recognition.start();
  }



  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, [disabled])
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();//组织页面刷新
    if ((!text.trim() && attachments.length === 0) || disabled) return;
    onSend(text, attachments, selectedModel);
    setText('');
    setAttachments([]);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 w-full">
      {/** 附件预览区，当选中附件时出现 */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((file, idx) => (
            <div key={idx} className="flex items-center gap-1 bg-slate-100 text-slate-700 text-xs px-2 py-1 rounded-md">
              <span className="truncate max-w-[100px]">{file.name}</span>
              <button type='button' onClick={() => removeAttachment(idx)} className="hover:text-red-500">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          type="file"
          multiple
          className="hidden"
          ref={fileInputRef}
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2 text-gray-500 hover:text-blue-600 rounded-md transition-colors"
          disabled={disabled}
        >
          <Paperclip className="w-5 h-5" />
        </button>
        {/* 模型选择器 */}
        <div ref={modelRef} className="relative">
          <button
            type="button"
            onClick={() => setIsModelOpen(!isModelOpen)}
            className={`flex items-center gap-1 px-3 min-w-[100px] justify-center bg-slate-100 text-slate-600 text-sm rounded-md hover:bg-slate-200 transition-colors ${MODEL_CONFIG[selectedModel as keyof typeof MODEL_CONFIG]?.isFree
              }`}
          >
            {selectedModel === 'qwen-turbo' && <Sparkles className="w-3 h-3" />}
            {selectedModel === 'qwen-plus' && <Coins className="w-3 h-3" />}
            {selectedModel === 'qwen-max' && <Coins className="w-3 h-3" />}
            {MODEL_CONFIG[selectedModel as keyof typeof MODEL_CONFIG]?.name || selectedModel}
            <ChevronDown className="w-4 h-4" />
          </button>
          {isModelOpen && (
            <div className="absloute flex flex-col bottom-full mb-1 left-0 min-w-[100px] bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-10">
              {(Object.keys(MODEL_CONFIG) as Array<keyof typeof MODEL_CONFIG>).map((modelId) => {
                const config = MODEL_CONFIG[modelId];
                const isSelected = modelId === selectedModel;
                return (
                  <button
                    key={modelId}
                    type="button"
                    onClick={() => {
                      setSelectedModel(modelId);
                      setIsModelOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3 text-sm hover:bg-slate-100 transition-colors flex items-center justify-between ${isSelected ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      {config.isFree ? (
                        <Sparkles className="w-4 h-4 text-green-500" />
                      ) : (
                        <Coins className="w-4 h-4 text-orange-500" />
                      )}
                      <span>{config.name}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        {/* 语音输入按钮 */}
        <button
          type='button'
          onClick={toggleRecording}
          disabled={disabled}
          title={isRecording ? '点击停止' : '语音输入'}
          className={`p-2 rounded-md transition-colors shrink-0 ${isRecording
            ? "text-red-500 bg-red-500 animate-pulse"
            : "text-gray-500 hover:text-blue-600"
            }`}
        >
          {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={disabled ? "AI 处理中..." : "输入任务流指令..."}
          disabled={disabled}
          className="flex-1 p-2 border -rounder-md text-black"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          发送
        </button>
      </div>
    </form >
  )
}