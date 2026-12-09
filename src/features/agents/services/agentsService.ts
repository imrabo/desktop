import { apiClient } from "@/lib/api/client";
import type { Agent, AgentCategory, AgentRegistration, AgentWaitlist } from "../types";

export const agentsService = {
  list: () => apiClient.get<Agent[]>("/agents"),
  get: (id: string) => apiClient.get<Agent>(`/agents/${encodeURIComponent(id)}`),
  categories: () => apiClient.get<AgentCategory[]>("/agents/categories"),
  registrations: (agentId: string) => apiClient.get<AgentRegistration[]>(`/agents/${encodeURIComponent(agentId)}/registrations`),
  waitlist: (agentId: string) => apiClient.get<AgentWaitlist[]>(`/agents/${encodeURIComponent(agentId)}/waitlist`),
  create: (data: Omit<Agent, "id" | "createdAt" | "updatedAt" | "registrationsCount" | "waitlistCount" | "status">) =>
    apiClient.post<Agent>("/agents", data),
  update: (id: string, data: Partial<Agent>) =>
    apiClient.patch<Agent>(`/agents/${encodeURIComponent(id)}`, data),
  delete: (id: string) => apiClient.delete<void>(`/agents/${encodeURIComponent(id)}`),
};

// Backward-compatible method names for existing feature consumers.
export const legacyAgentsService = {
  fetchAgents: agentsService.list,
  fetchAgentById: agentsService.get,
  fetchCategories: agentsService.categories,
  fetchRegistrations: agentsService.registrations,
  fetchWaitlist: agentsService.waitlist,
  createAgent: agentsService.create,
  updateAgent: agentsService.update,
  deleteAgent: agentsService.delete,
};
export { legacyAgentsService as default };
