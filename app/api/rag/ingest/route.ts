import { NextRequest } from "next/server";
import OpenAI from "openai";
import { Pinecone } from "@pinecone-database/pinecone";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";

//1.初始化 OpenAI (阿里云兼容)
const openai = new OpenAI({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.QWEN_API_KEY
});

//2. 初始化Pinecone
//确保.env.local中有PINECONE_API_KEY

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY! });

const pineconeIndex = pinecone.index('yunfei-rag-index');

export async function POST(req: NextRequest) {
    try {
        const { text, filename } = await req.json();
        if (!text) {
            return new Response(JSON.stringify({ error: "没有提供文本内容" }), { status: 400 });
        }
        //=====================
        //核心逻辑 1.文本切块(Chunking)
        //为什么切块?因为大段文本直接向量化会导致细节丢失。
        //=====================
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 300, //每块大约300个字符
            chunkOverlap: 50, //上下块重叠50个字符,防止一句话被完全切断
        });

        //切分文本
        const output = await splitter.createDocuments([text]);
        const chunks = output.map(doc => doc.pageContent);

        //==========================
        //核心逻辑 2. 把文字转成向量(Embedding)
        //==========================
        const vectors = [];

        for (let i = 0; i < chunks.length; i++) {
            const chunkText = chunks[i];
            //调用大模型，将这一段文字变成1536维的浮点数数组
            const embeddingResponse = await openai.embeddings.create({
                model: 'text-embedding-v2',
                input: chunkText,
            });
            const embedding = embeddingResponse.data[0].embedding;
            //构造Pinecone需要的数据格式
            vectors.push({
                id: `${filename}-chunk-${i}`,//给这段文字一个唯一的ID
                values: embedding, // 1536维度的向量
                metadata: {         //元数据,将来检索时,靠它读出原文
                    text: chunkText,
                    source: filename
                }
            });
        }
        //===================
        //核心逻辑 3.存入Pinecone
        //upsert代表:有则更新,无则插入
        //===================
        await pineconeIndex.upsert({ records: vectors });
        return new Response(JSON.stringify({ success: true, chunksCount: chunks.length }), { status: 200 });
    } catch (error) {
        console.error("Pinecone入库失败", error);
        return new Response(JSON.stringify({ error: "处理失败" }), { status: 500 });

    }
}
