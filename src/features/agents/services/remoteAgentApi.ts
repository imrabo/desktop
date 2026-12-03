import { apiClient } from "@/lib/api/client";

export interface RemoteAgent {
  id: number;
  workspace_id: number;
  name: string;
  slug: string;
  description: string;
  system_prompt: string;
  icon: string;
  color: string;
  model: string;
  temperature: number;
  max_tokens: number | null;
  enabled: boolean;
  is_default: boolean;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateRemoteAgent {
  workspace_id: number;
  name: string;
  slug: string;
  description?: string;
  system_prompt: string;
  icon?: string;
  color?: string;
  model: string;
  temperature?: number;
  max_tokens?: number | null;
  enabled?: boolean;
  is_default?: boolean;
  created_by: number;
}

export type UpdateRemoteAgent = Partial<Omit<CreateRemoteAgent, "workspace_id" | "created_by">> & { updated_by?: number };

export const remoteAgentApi = {
  list: () => apiClient.get<RemoteAgent[]>("/agents"),
  get: (id: number) => apiClient.get<RemoteAgent>(`/agents/${id}`),
  create: (input: CreateRemoteAgent) => apiClient.post<RemoteAgent>("/agents", input),
  update: (id: number, input: UpdateRemoteAgent) => apiClient.patch<RemoteAgent>(`/agents/${id}`, input),
  delete: (id: number) => apiClient.delete<void>(`/agents/${id}`),
  listSubAgents: () => apiClient.get<RemoteAgent[]>("/sub-agents/agents"),
  getSubAgent: (id: number) => apiClient.get<RemoteAgent>(`/sub-agents/agents/${id}`),
  createSubAgent: (input: CreateRemoteAgent) => apiClient.post<RemoteAgent>("/sub-agents/agents", input),
  updateSubAgent: (id: number, input: UpdateRemoteAgent) => apiClient.patch<RemoteAgent>(`/sub-agents/agents/${id}`, input),
  deleteSubAgent: (id: number) => apiClient.delete<void>(`/sub-agents/agents/${id}`),
};
