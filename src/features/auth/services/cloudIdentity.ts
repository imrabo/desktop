import type { ApiUser } from "./authService";
import { workspaceApi } from "@/features/workspace/services/workspaceApi";
import { remoteAgentApi } from "@/features/agents/services/remoteAgentApi";

const WORKSPACE_KEY = "imrabo:workspace-id";
const USER_KEY = "imrabo:user-id";

export async function initializeCloudIdentity(user: ApiUser): Promise<string> {
  localStorage.setItem(USER_KEY, String(user.id));

  const teams = await workspaceApi.listTeams();
  const storedWorkspaceId = localStorage.getItem(WORKSPACE_KEY);
  const selected =
    teams.find((team) => String(team.id) === storedWorkspaceId) ?? teams[0];

  let workspaceId = selected ? String(selected.id) : "";

  if (!workspaceId) {
    const slugBase =
      (user.email.split("@")[0] || "personal")
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 70) || "personal";
    const created = await workspaceApi.createTeam({
      name: "Personal workspace",
      slug: `${slugBase}-${user.id}-${Math.floor(Date.now() / 1000)}`,
      description: "Personal ImRabo workspace",
    });
    workspaceId = String(created.id);
  }

  if (!workspaceId) {
    throw new Error("The backend did not return a valid workspace identifier.");
  }

  localStorage.setItem(WORKSPACE_KEY, workspaceId);

  const agents = await remoteAgentApi.list();
  if (!agents.length) {
    await remoteAgentApi.create({
      workspace_id: Number(workspaceId),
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
