export type MessageRole = "user" | "assistant" | "system";

export type ToolExecutionStatus = "pending" | "running" | "completed" | "failed" | "cancelled";

export interface ToolExecution {
  id: string;
  name: string;
  arguments: string;
  result?: string;
  error?: string;
  status: ToolExecutionStatus;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  metrics?: { promptTokens?: number; completionTokens?: number; tokensPerSecond?: number; durationMs?: number; estimated?: boolean };
  sources?: Array<{ title: string; url: string }>;
  toolExecutions?: ToolExecution[];
}
export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
  projectId?: string | null;
}
