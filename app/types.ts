export interface Message {
  role: 'user' | 'assistant',
  content: string,
  attachments?: Attachment[]
}
export interface ChatState {
  sessions: Record<string, Message[]>,
  sessionTitles: Record<string, string>,
  chatSessionId: string,
  userId: string,
  isLoading: boolean,
  currentSessionId: string,
}
export interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}
export interface Attachment {
  name: string,
  type: string, //例如'png/jepg等'
  dataUrl: string, //文件的base64字符串
}
export const MODEL_CONFIG = {
  'qwen-turbo': { name: '通义千言 Turbo', isFree: true },
  'qwen-plus': { name: '通义千言 Plus', isFree: false },
  'qwen-max': { name: '通义千言 Max', isFree: false },
}

export interface UserInfo {
  id: string;
  email: string;
  name: string | null;
  balance: number;
  createdAt: Date;
}

export interface Package {
  id: string;
  amount: number;
  tokens: number;
  bonus: number;
  label: string;
  popular?: boolean;
}