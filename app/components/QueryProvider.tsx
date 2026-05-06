'use client'

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"

export default function QueryProvider({ children }: { children: React.ReactNode }) {
    //用useState确保整个应用的生命周期内只有一个QueryClient实例,
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 60 * 1000,//一分钟内的数据被认为是新的，不同重发请求
                refetchOnWindowFocus: false, //离开浏览器再切回来时，默认不自动刷新（避免过度请求）
            },
        },
    }));

    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    )
}