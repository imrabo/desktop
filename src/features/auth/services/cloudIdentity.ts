import type { ApiUser } from "./authService";
import { workspaceApi } from "@/features/workspace/services/workspaceApi";
import { remoteAgentApi } from "@/features/agents/services/remoteAgentApi";

const WORKSPACE_KEY = "imrabo:workspace-id";
const USER_KEY = "imrabo:user-id";

export async function initializeCloudIdentity(user: ApiUser) {
  localStorage.setItem(USER_KEY, String(user.id));
  const teams = await workspaceApi.listTeams();
  let workspaceId = Number(localStorage.getItem(WORKSPACE_KEY));
  const selected = teams.find((team) => String(team.id) === String(workspaceId)) ?? teams[0];

  if (selected) workspaceId = Number(selected.id);
  if (!Number.isInteger(workspaceId) || workspaceId <= 0) {
    // The current API contract has no standalone workspace-create route; teams are the available tenant container.
    const slugBase = (user.email.split("@")[0] || "personal")
      .toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "personal";
    const created = await workspaceApi.createTeam({
      name: "Personal workspace",
      slug: `${slugBase}-${user.id}-${Math.floor(Date.now() / 1000)}`,
      description: "Personal ImRabo workspace",
    });
    workspaceId = Number(created.id);
  }

  if (!Number.isInteger(workspaceId) || workspaceId <= 0) {
    throw new Error("The backend did not return a valid workspace identifier.");
  }
  localStorage.setItem(WORKSPACE_KEY, String(workspaceId));

  const agents = await remoteAgentApi.list();
  if (!agents.length) {
    await remoteAgentApi.create({
      workspace_id: workspaceId,
      name: "ImRabo Assistant",
      slug: "imrabo-assistant",
      description: "Your personal ImRabo assistant.",
      system_prompt: "You are ImRabo, a helpful AI assistant.",
      model: "default",
      created_by: user.id,
      is_default: true,
      enabled: true,
    });
  }
  return workspaceId;
}

export function clearCloudIdentity() {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(WORKSPACE_KEY);
}
