import type { McpServer } from "../types/mcp.types";

export function isMcpServer(value: unknown): value is McpServer {
  if (!value || typeof value !== "object") return false;
  const server = value as Record<string, unknown>;

  return (
    typeof server.id === "string" &&
    typeof server.name === "string" &&
    (server.transport === "stdio" || server.transport === "http") &&
    typeof server.connected === "boolean" &&
    typeof server.toolCount === "number"
  );
}
