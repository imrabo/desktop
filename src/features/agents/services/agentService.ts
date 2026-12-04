import { readJson, writeJson } from "@/core/storage/json-store";
import { agentSchema } from "../schemas/agent.schema";
import type { Agent } from "../types/agent.types";
import { remoteAgentApi, type RemoteAgent } from "./remoteAgentApi";

const KEY = "agents";
const DEFAULT_AGENTS: Agent[] = [{
  id: "default",
  name: "ImRabo Agent",
  description: "Primary assistant. Configure an AI provider to start.",
  model: "default",
  enabledTools: [],
  enabled: true,
}];

const cloudWorkspaceId = () => {
  if (typeof localStorage === "undefined") return null;
  const id = Number(localStorage.getItem("imrabo:workspace-id"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
const cloudUserId = () => {
  if (typeof localStorage === "undefined") return null;
  const id = Number(localStorage.getItem("imrabo:user-id"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
function fromRemote(remote: RemoteAgent): Agent {
  return {
    id: String(remote.id),
    name: remote.name,
    description: remote.description ?? "",
    model: remote.model,
    enabledTools: [],
    enabled: remote.enabled,
    systemPrompt: remote.system_prompt,
    instructions: "",
    marketplaceManaged: false,
  };
}
function toRemote(input: Agent, workspaceId: number, userId: number) {
  const slug = input.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 140);
  return {
    workspace_id: workspaceId,
    name: input.name,
    slug: slug || "imrabo-agent",
    description: input.description,
    system_prompt: input.systemPrompt ?? input.instructions ?? "",
    icon: "",
    color: "",
    model: input.model || "default",
    temperature: 0.3,
    max_tokens: null,
    enabled: input.enabled !== false,
    is_default: input.id === "default",
    created_by: userId,
  };
}
export async function listAgents(): Promise<Agent[]> {
  const stored = await readJson<unknown>(KEY, DEFAULT_AGENTS);
  if (!Array.isArray(stored)) throw new Error("Stored agent configuration is invalid.");
  const local = stored.map((item) => agentSchema.parse(item));
  if (!cloudWorkspaceId()) return local;
  try {
    const remote = await remoteAgentApi.list();
    if (!remote.length) return local;
    const merged = remote.map((item) => {
      const remoteAgent = fromRemote(item);
      const localAgent = local.find((agent) => agent.id === remoteAgent.id);
      return localAgent
        ? { ...remoteAgent, ...localAgent, id: remoteAgent.id }
        : remoteAgent;
    });
    const remoteIds = new Set(merged.map((agent) => agent.id));
    const localOnly = local.filter((agent) => !remoteIds.has(agent.id) && !/^\d+$/.test(agent.id));
    const result = [...merged, ...localOnly];
    await writeJson(KEY, result);
    return result;
  } catch (error) {
    console.warn("Agent cloud sync unavailable; using local agents.", error);
    return local;
  }
}
export async function getAgent(id: string): Promise<Agent | undefined> {
  return (await listAgents()).find((agent) => agent.id === id);
}
export async function saveAgent(input: Omit<Agent, "id"> & { id?: string }): Promise<Agent> {
  const agents = await readJson<Agent[]>(KEY, DEFAULT_AGENTS);
  const agent = agentSchema.parse({ ...input, id: input.id ?? crypto.randomUUID() });
  const workspaceId = cloudWorkspaceId();
  const userId = cloudUserId();
  if (workspaceId && userId) {
    try {
      const payload = toRemote(agent, workspaceId, userId);
      if (agent.id && /^\d+$/.test(agent.id)) await remoteAgentApi.update(Number(agent.id), { ...payload, updated_by: userId });
      else {
        const created = await remoteAgentApi.create(payload);
        (agent as Agent).id = String(created.id);
      }
    } catch (error) {
      throw new Error(error instanceof Error ? `Unable to save agent to your ImRabo account: ${error.message}` : "Unable to save agent to your ImRabo account.", { cause: error });
    }
  }
  const index = agents.findIndex((item) => item.id === agent.id);
  if (index >= 0) agents[index] = agent; else agents.push(agent);
  await writeJson(KEY, agents);
  return agent;
}
export async function deleteAgent(id: string): Promise<void> {
  if (id === "default") throw new Error("The primary ImRabo agent cannot be deleted.");
  if (cloudWorkspaceId() && /^\d+$/.test(id)) await remoteAgentApi.delete(Number(id));
  await writeJson(KEY, (await readJson<Agent[]>(KEY, DEFAULT_AGENTS)).filter((agent) => agent.id !== id));
}
