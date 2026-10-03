import type { McpServer } from "../types/mcp.types";

export function McpServerCard({ server }: { server: McpServer }) {
  return (
    <article style={{ padding: 16, border: "1px solid #e5e7eb", borderRadius: 10 }}>
      <h3>{server.name}</h3>
      <p>Transport: {server.transport}</p>
      <small>
        {server.connected ? "Connected" : "Disconnected"} · {server.toolCount} tools
      </small>
    </article>
  );
}
