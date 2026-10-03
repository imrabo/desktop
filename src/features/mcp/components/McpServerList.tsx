import type { McpServer } from "../types/mcp.types";
import { McpServerCard } from "./McpServerCard";

export function McpServerList({ servers }: { servers: McpServer[] }) {
  if (servers.length === 0) {
    return <p>No MCP servers configured.</p>;
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {servers.map((server) => (
        <McpServerCard key={server.id} server={server} />
      ))}
    </div>
  );
}
