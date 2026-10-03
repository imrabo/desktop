export type McpTransport = "stdio" | "http";

export interface McpServer {
  id: string;
  name: string;
  transport: McpTransport;
  endpoint?: string;
  connected: boolean;
  toolCount: number;
}
