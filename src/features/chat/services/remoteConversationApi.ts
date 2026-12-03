import { apiClient } from "@/lib/api/client";

export interface RemoteConversation {
  id: number;
  workspace_id: number;
  agent_id: number;
  title: string;
  summary: string;
  status: "active" | "archived";
  pinned: boolean;
  last_message_at: string;
  message_count: number;
  token_count: number;
  created_by: number;
  created_at: string;
  updated_at: string;
}
export interface CreateRemoteConversation {
  workspace_id: number;
  agent_id: number;
  title?: string;
  summary?: string;
  status?: "active" | "archived";
  pinned?: boolean;
  created_by: number;
}
export type UpdateRemoteConversation = Partial<Pick<RemoteConversation, "agent_id" | "title" | "summary" | "status" | "pinned" | "last_message_at" | "message_count" | "token_count">>;

export const remoteConversationApi = {
  list: () => apiClient.get<RemoteConversation[]>("/conversations"),
  get: (id: number) => apiClient.get<RemoteConversation>(`/conversations/${id}`),
  create: (input: CreateRemoteConversation) => apiClient.post<RemoteConversation>("/conversations", input),
  update: (id: number, input: UpdateRemoteConversation) => apiClient.patch<RemoteConversation>(`/conversations/${id}`, input),
  delete: (id: number) => apiClient.delete<void>(`/conversations/${id}`),
};
