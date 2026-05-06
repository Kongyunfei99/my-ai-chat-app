import { useState } from 'react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'

export default function CodeBlock({ language, value }: { language: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-4">
      <button
        onClick={handleCopy}
        className='absolute right-2 top-2 z-10 p-1.5 rounded-md bg-gray-700/50 text-gray-300 opacity-0 group-hover:opacity-100 transition-all hover:bg-gray-600 border border-gray-500/30'
      >
        {copied ? (
          <span className='text-xs text-green-400'>已复制</span>
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 012-2v-8a2 2 0 01-2-2h-8a2 2 0 01-2 2v8a2 2 0 012 2z" />
          </svg>
        )}
      </button>
      <div className="absolute left-4 top-2 text-xs text-gray-500 pointer-events-none uppercase">
        {language}
      </div>
      <SyntaxHighlighter
        language={language}
        style={vscDarkPlus}
        PreTag="div"
        className="pt-10! pb-4! my-0! rounded-xl"
      >
        {value}
      </SyntaxHighlighter>
    </div>
  )
}
