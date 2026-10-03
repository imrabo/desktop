import type { Agent } from "../types/agent.types";

interface AgentSelectorProps {
  agents: Agent[];
  value?: string;
  onChange?: (id: string) => void;
}

export function AgentSelector({ agents, value, onChange }: AgentSelectorProps) {
  return (
    <select value={value ?? ""} onChange={(event) => onChange?.(event.target.value)}>
      <option value="" disabled>
        Select agent
      </option>
      {agents.map((agent) => (
        <option key={agent.id} value={agent.id}>
          {agent.name}
        </option>
      ))}
    </select>
  );
}
