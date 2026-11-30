export type MessageRole = "user" | "assistant" | "system";
export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  metrics?: { promptTokens?: number; completionTokens?: number; tokensPerSecond?: number; durationMs?: number; estimated?: boolean };
  sources?: Array<{ title: string; url: string }>;
}
export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  projectId?: string | null;
}
