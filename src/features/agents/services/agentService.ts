import { readJson, writeJson } from "@/core/storage/json-store";
import type { Agent } from "../types/agent.types";

const KEY = "agents";
const DEFAULT_AGENTS: Agent[] = [{
  id: "default",
  name: "ImRabo Agent",
  description: "Primary assistant. Configure an AI provider to start.",
  model: "default",
  enabledTools: [],
}];

export async function listAgents(): Promise<Agent[]> {
  return readJson(KEY, DEFAULT_AGENTS);
}

export async function getAgent(id: string): Promise<Agent | undefined> {
  return (await listAgents()).find((agent) => agent.id === id);
}

export async function saveAgent(input: Omit<Agent, "id"> & { id?: string }): Promise<Agent> {
  const agents = await listAgents();
  const agent: Agent = { ...input, id: input.id ?? crypto.randomUUID() };
  const index = agents.findIndex((item) => item.id === agent.id);
  if (index >= 0) agents[index] = agent;
  else agents.push(agent);
  await writeJson(KEY, agents);
  return agent;
}

export async function deleteAgent(id: string): Promise<void> {
  if (id === "default") throw new Error("The primary ImRabo agent cannot be deleted.");
  await writeJson(KEY, (await listAgents()).filter((agent) => agent.id !== id));
}
