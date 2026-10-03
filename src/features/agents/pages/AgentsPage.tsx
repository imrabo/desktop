import { AgentList } from "../components/AgentList";
import { useAgents } from "../hooks/useAgents";

export default function AgentsPage() {
  const { agents, isLoading } = useAgents();

  return (
    <main style={{ padding: 24 }}>
      <h1>Agents</h1>
      <p>Configure the agents available to ImRabo.</p>
      {isLoading ? <p>Loading...</p> : <AgentList agents={agents} />}
    </main>
  );
}
