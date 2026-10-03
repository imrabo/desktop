import type { McpServer } from "../types/mcp.types";

const servers: McpServer[] = [];

export async function listMcpServers(): Promise<McpServer[]> {
  return servers;
}

export async function connectMcpServer(id: string): Promise<void> {
  console.log("POC connect MCP server:", id);
}
