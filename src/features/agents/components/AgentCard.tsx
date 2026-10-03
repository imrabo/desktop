import type { Agent } from "../types/agent.types";

export function AgentCard({ agent }: { agent: Agent }) {
  return (
    <article style={{ padding: 16, border: "1px solid #e5e7eb", borderRadius: 10 }}>
      <h3>{agent.name}</h3>
      <p>{agent.description}</p>
      <small>Model: {agent.model}</small>
    </article>
  );
}
