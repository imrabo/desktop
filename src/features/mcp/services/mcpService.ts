import { invoke, isTauri } from "@tauri-apps/api/core";
import { readJson, writeJson } from "@/core/storage/json-store";
import type { McpServer } from "../types/mcp.types";

const KEY = "mcp-servers";

export async function listMcpServers(): Promise<McpServer[]> {
  return readJson<McpServer[]>(KEY, []);
}

export async function saveMcpServer(server: Omit<McpServer, "id"> & { id?: string }): Promise<McpServer> {
  const servers = await listMcpServers();
  const saved = { ...server, id: server.id ?? crypto.randomUUID() } as McpServer;
  const index = servers.findIndex((item) => item.id === saved.id);
  if (index >= 0) servers[index] = saved;
  else servers.push(saved);
  await writeJson(KEY, servers);
  return saved;
}

export async function deleteMcpServer(id: string): Promise<void> {
  await writeJson(KEY, (await listMcpServers()).filter((server) => server.id !== id));
}

export async function connectMcpServer(id: string): Promise<void> {
  if (!isTauri()) {
    throw new Error("MCP server transport is available only in the packaged desktop application.");
  }
  await invoke("mcp_connect", { serverId: id });
}
