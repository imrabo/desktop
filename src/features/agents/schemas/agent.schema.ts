import type { Agent } from "../types/agent.types";

export function isAgent(value: unknown): value is Agent {
  if (!value || typeof value !== "object") return false;
  const agent = value as Record<string, unknown>;

  return (
    typeof agent.id === "string" &&
    typeof agent.name === "string" &&
    typeof agent.description === "string" &&
    typeof agent.model === "string" &&
    Array.isArray(agent.enabledTools)
  );
}
