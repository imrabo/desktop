import type { Agent } from "../types/agent.types";

const agents: Agent[] = [
  {
    id: "default",
    name: "ImRabo Agent",
    description: "Default local-first agent.",
    model: "default",
    enabledTools: [],
  },
];

export async function listAgents(): Promise<Agent[]> {
  return agents;
}

export async function getAgent(id: string): Promise<Agent | undefined> {
  return agents.find((agent) => agent.id === id);
}
