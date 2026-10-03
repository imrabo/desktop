import { McpServerForm } from "../components/McpServerForm";
import { McpServerList } from "../components/McpServerList";
import { useMcp } from "../hooks/useMcp";

export default function McpPage() {
  const { servers, isLoading } = useMcp();

  return (
    <main style={{ padding: 24 }}>
      <h1>MCP</h1>
      <p>Manage Model Context Protocol servers and tools.</p>
      <McpServerForm />
      <hr style={{ margin: "24px 0" }} />
      {isLoading ? <p>Loading...</p> : <McpServerList servers={servers} />}
    </main>
  );
}
