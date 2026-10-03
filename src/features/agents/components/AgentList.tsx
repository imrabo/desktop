import type { Agent } from "../types/agent.types";
import { AgentCard } from "./AgentCard";

export function AgentList({ agents }: { agents: Agent[] }) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {agents.map((agent) => (
        <AgentCard key={agent.id} agent={agent} />
      ))}
    </div>
  );
}
