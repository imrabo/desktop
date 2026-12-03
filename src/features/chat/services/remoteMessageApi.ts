import { apiClient } from "@/lib/api/client";

export type RemoteMessageRole = "user" | "assistant" | "system" | "tool";
export type RemoteMessageStatus = "pending" | "streaming" | "completed" | "failed";
export interface RemoteMessage {
  id: number;
  conversation_id: number;
  workspace_id: number;
  role: RemoteMessageRole;
  content: string;
  status: RemoteMessageStatus;
  token_usage: Record<string, unknown>;
  metadata: Record<string, unknown>;
  created_at: string;
}
export interface CreateRemoteMessage {
  conversation_id: number;
  workspace_id: number;
  role: RemoteMessageRole;
  content: string;
  status?: RemoteMessageStatus;
  token_usage?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}
export type UpdateRemoteMessage = Partial<Pick<RemoteMessage, "content" | "status" | "token_usage" | "metadata">>;

export const remoteMessageApi = {
  list: () => apiClient.get<RemoteMessage[]>("/messages"),
  get: (id: number) => apiClient.get<RemoteMessage>(`/messages/${id}`),
  create: (input: CreateRemoteMessage) => apiClient.post<RemoteMessage>("/messages", input),
  update: (id: number, input: UpdateRemoteMessage) => apiClient.patch<RemoteMessage>(`/messages/${id}`, input),
  delete: (id: number) => apiClient.delete<void>(`/messages/${id}`),
};
