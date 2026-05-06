import { useState, useEffect, useRef } from 'react'
import { Attachment, Message } from '../types';
import {
  askAI,
  fetchMessageBySession,
  saveMessage,
  fetchUserSessions,
  createNewSession,
  deleteSession as deleteSessionFromDB,
  updateSessionTitle
} from '../actions';
import { useReducer } from 'react';
import { ChatState } from '../types';
import { generateTitle } from '../actions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

type actions = { type: 'SEND_MESSAGE_START' }
  | { type: 'SEND_MESSAGE_END' }
  | { type: 'RESTORE_ALL'; payload: { sessions: Record<string, Message[]>, sessionTitles?: Record<string, string>, currentSessionId: string } }
  | { type: 'CREATE_SESSION'; payload: { sessionId: string; title?: string } }
  | { type: 'SWITCH_SESSION'; payload: string }
  | { type: 'DELETE_SESSION'; payload: string }
  | { type: 'ADD_MESSAGE'; payload: { sessionId: string; message: Message } }
  | { type: 'UPDATE_SESSION_TITLE'; payload: { sessionId: string; title: string } }
  | { type: 'UPDATE_LAST_MESSAGE'; payload: { sessionId: string; content: string } }
  | { type: 'SET_MESSAGES'; payload: { sessionId: string; messages: Message[] } };
function chatReducer(state: ChatState, action: actions): ChatState {
  let { sessions, isLoading, currentSessionId } = { ...state };
  switch (action.type) {
    case 'SEND_MESSAGE_START':
      return {
        ...state,
        isLoading: true
      }
    case 'SEND_MESSAGE_END':
      return {
        ...state,
        isLoading: false
      }
    case 'ADD_MESSAGE':
      const targetId = action.payload.sessionId;
      const newMsg = action.payload.message;
      return {
        ...state,
        isLoading: false,
        sessions: {
          ...state.sessions, [targetId]: [
            ...(sessions[targetId] || []), newMsg
          ]
        }
      }
    case 'RESTORE_ALL':
      return {
        ...state,
        sessions: action.payload.sessions,
        sessionTitles: action.payload.sessionTitles || {},
        currentSessionId: action.payload.currentSessionId
      };
    case 'CREATE_SESSION':
      return {
        ...state,
        sessions: { ...state.sessions, [action.payload.sessionId]: [] },
        currentSessionId: action.payload.sessionId
      }
    case 'SWITCH_SESSION':
      return {
        ...state,
        currentSessionId: action.payload
      }
    case 'DELETE_SESSION':
      const newSessions = { ...state.sessions };
      const newSessionTitle = { ...state.sessionTitles };
      delete newSessionTitle[action.payload];
      delete newSessions[action.payload];
      const remainingIds = Object.keys(newSessions);
      const nextId = remainingIds.length > 0 ? remainingIds[0] : 'default';
      return {
        ...state,
        sessions: newSessions,
        sessionTitles: newSessionTitle,
        currentSessionId: nextId
      }
    case 'UPDATE_SESSION_TITLE':
      return {
        ...state,
        sessionTitles: { ...state.sessionTitles, [action.payload.sessionId]: action.payload.title }
      }
    case 'UPDATE_LAST_MESSAGE':
      const sessionId = action.payload.sessionId;
      const msgs = [...(state.sessions[sessionId] || [])];
      //找到这个会话里的最后一条消息(必定是AI正在回复的那条), 只更新它的文字内容
      if (msgs.length > 0) {
        msgs[msgs.length - 1] = { ...msgs[msgs.length - 1], content: action.payload.content };
      }
      return {
        ...state,
        sessions: { ...state.sessions, [sessionId]: msgs }
      }
    case 'SET_MESSAGES':
      return {
        ...state,
        sessions: { ...state.sessions, [action.payload.sessionId]: action.payload.messages }
      }
    default:
      return state;
  }
}
export default function useChat(userId: string) {
  const initialState: ChatState = {
    sessions: {},
    sessionTitles: {},
    chatSessionId: '',
    userId: userId,
    currentSessionId: '',
    isLoading: false
  };
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const queryClient = useQueryClient();
  //====================
  //1.使用 React Query 自动获取对话列表
  //==================
  const { data: sessions = [], isLoading: isSessionsLoading } = useQuery({
    queryKey: ['sessions', userId], //使用userId作为键,换账号时会自动重新拉取
    queryFn: async () => {
      console.log('[ReactQuery] 开始拉取会话列表...');
      const fetchedSessions = await fetchUserSessions();

      //如果完全没有对话历史,就自动帮用户建一个
      if (fetchedSessions.length === 0) {
        const newSession = await createNewSession('新对话');
        return [newSession];
      }
      return fetchedSessions;
    },
    enabled: !!userId, // 只有当 userId 存在时,才允许发请求
  });
  //======================
  //2.监听到会话列表就绪后,同步给 Reducer
  //======================
  useEffect(() => {
    //只要 React Query 拿到了数据， 且我们当前还没有选中的会话
    if (sessions.length > 0 && !state.currentSessionId) {
      const titlesData: Record<string, string> = {};
      const emptySessions: Record<string, Message[]> = {};
      sessions.forEach(s => {
        titlesData[s.id] = s.title;
        emptySessions[s.id] = [];
      });

      dispatch({
        type: "RESTORE_ALL",
        payload: {
          sessions: emptySessions, //注意，这里不再把所有消息都拉出来了，先放个空对象
          sessionTitles: titlesData,
          currentSessionId: sessions[0].id
        }
      });
    }
  }, [sessions, state.currentSessionId]);
  //=============================
  //3. 监听选中会话的变化，按需拉取消息记录
  //===========================
  const { data: messages = [], isLoading: isMessagesLoading } = useQuery({
    queryKey: ['messages', state.currentSessionId],
    queryFn: async () => {
      console.log(`[ReactQuery] 开始拉取会话 ${state.currentSessionId} 的历史消息...`);
      return await fetchMessageBySession(state.currentSessionId);
    },
    enabled: !!state.currentSessionId,
  })
  //4.将查到的历史消息同步给 Reducer 显示在屏幕上
  useEffect(() => {
    if (messages.length > 0 && state.currentSessionId) {
      const localMessages = state.sessions[state.currentSessionId];
      if (localMessages && localMessages.length === 0)
        dispatch({
          type: 'SET_MESSAGES',
          payload: {
            sessionId: state.currentSessionId,
            messages: messages
          }
        });
    }
  }, [messages, state.currentSessionId]);
  /*--------------
    发送消息
   --------------*/
  const handleMessage = async (text: string, files: Attachment[] = [], model?: string) => {
    // 直接用 state.currentSessionId，不要先存变量
    if (!state.currentSessionId) {
      console.error("没有选中的会话");
      return;
    }
    //判断对话数组是不是空的
    const isFirstMessage = (state.sessions[state.currentSessionId] || []).length === 0;
    const userMsg: Message = { role: 'user', content: text };
    dispatch({ type: 'ADD_MESSAGE', payload: { sessionId: state.currentSessionId, message: userMsg } })
    dispatch({ type: 'SEND_MESSAGE_START' });
    try {
      //首次消息生成标题
      if (isFirstMessage) {
        const title = await generateTitle(text);
        if (title?.trim()) {
          dispatch({ type: 'UPDATE_SESSION_TITLE', payload: { sessionId: state.currentSessionId, title: title.trim() } });
          await updateSessionTitle(state.currentSessionId, title.trim());
        }
      }
      //1.先在界面上放一条空的 AI 消息占位, 假装他开始思考了
      let aiContent = '';
      dispatch({
        type: 'ADD_MESSAGE',
        payload: { sessionId: state.currentSessionId, message: { role: 'assistant', content: aiContent } }
      });
      //获取当前对话的历史记录(注意: 因为 React 的 state 是快照， 此时拿到的history刚好不包含当前发送的新问题)
      const history = state.sessions[state.currentSessionId] || [];
      //2.发起请求到API
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-type': 'application/json' },
        body: JSON.stringify({ text, files, model, history })
      });
      //余额不足拦截
      if (response.status === 403) {
        dispatch({
          type: 'UPDATE_LAST_MESSAGE',
          payload: { sessionId: state.currentSessionId, content: '余额不足,请充值后再使用付费模型.' }
        });
        dispatch({ type: 'SEND_MESSAGE_END' });
        return;
      }

      //3.拿到数据流的“读取器”(Reader)
      const reader = response.body?.getReader();
      const decoder = new TextDecoder("utf-8");
      if (reader) {
        //开一个死循环,只要AI还在回复,就不停
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          //把读到的字节解码成字符串,拼到总回复里
          const chunk = decoder.decode(value, { stream: true });
          aiContent += chunk;

          //触发Reducer,更新屏幕上的字
          dispatch({
            type: 'UPDATE_LAST_MESSAGE',
            payload: { sessionId: state.currentSessionId, content: aiContent }
          });
        }
      }
      //4.AI彻底回复结束,把对话保存到数据库中
      await saveMessage(state.currentSessionId, 'user', text);
      if (aiContent.trim())
        await saveMessage(state.currentSessionId, 'assistant', aiContent || 'AI出错');
    } finally {
      dispatch({ type: 'SEND_MESSAGE_END' })
    }
  }

  /*--------------
    创建新会话 (使用 useMutation)
    ---------------*/
  const createSeesionMutation = useMutation({
    mutationFn: () => createNewSession('新对话'),
    onSuccess: (newSession) => {
      //核心魔法: 告诉管家 'sessions' 的缓存脏了, 管家会在后台自动触发拉取, 你的侧边栏就自动多出一个会话了!
      queryClient.invalidateQueries({ queryKey: ['sessions', userId] });
      //让界面选中这个会话
      dispatch({
        type: 'CREATE_SESSION',
        payload: { sessionId: newSession.id, title: newSession.title }
      });
    }
  });

  const createSession = () => createSeesionMutation.mutate();
  /*--------------
    切换会话
    ---------------*/
  const switchSession = (sessionId: string) => {
    dispatch({ type: 'SWITCH_SESSION', payload: sessionId });
  };
  /*--------------
    删除会话
    ---------------*/
  const deleteSessionMutation = useMutation({
    mutationFn: (sessionId: string) => deleteSessionFromDB(sessionId),
    onSuccess: (_, deleteSessionId) => {
      queryClient.invalidateQueries({ queryKey: ['sessions', userId] });

      dispatch({
        type: 'DELETE_SESSION',
        payload: deleteSessionId
      });
    }
  });

  const deleteSession = (sessionId: string) => deleteSessionMutation.mutate(sessionId);
  const currentMessages = state.sessions[state.currentSessionId] || [];

  return { state, currentMessages, handleMessage, createSession, switchSession, deleteSession, isMessagesLoading };
}