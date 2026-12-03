import { apiClient } from "@/lib/api/client";

export interface Team {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  role?: string;
  [key: string]: unknown;
}
export interface TeamMember {
  user_id?: number;
  name?: string;
  email?: string;
  role?: string;
  [key: string]: unknown;
}

export const workspaceApi = {
  listTeams: () => apiClient.get<Team[]>("/teams"),
  getTeam: (id: string) => apiClient.get<Team>(`/teams/${encodeURIComponent(id)}`),
  createTeam: (input: { name: string; slug: string; description?: string }) => apiClient.post<Team>("/teams", input),
  updateTeam: (id: string, input: { name?: string; description?: string }) => apiClient.patch<Team>(`/teams/${encodeURIComponent(id)}`, input),
  deleteTeam: (id: string) => apiClient.delete<void>(`/teams/${encodeURIComponent(id)}`),
  listMembers: (id: string) => apiClient.get<TeamMember[]>(`/teams/${encodeURIComponent(id)}/members`),
  invite: (id: string, email: string, role: "member" | "admin" = "member") =>
    apiClient.post<Record<string, unknown>>(`/teams/${encodeURIComponent(id)}/invitations`, { email, role }),
  acceptInvitation: (token: string) =>
    apiClient.post<Record<string, unknown>>(`/teams/invitations/accept?token=${encodeURIComponent(token)}`, {}),
  removeMember: (id: string, userId: number) =>
    apiClient.delete<void>(`/teams/${encodeURIComponent(id)}/members/${userId}`),
};
