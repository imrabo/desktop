import { useEffect, useState } from "react";
import { listMcpServers } from "../services/mcpService";
import type { McpServer } from "../types/mcp.types";

export function useMcp() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    listMcpServers()
      .then(setServers)
      .finally(() => setIsLoading(false));
  }, []);

  return { servers, isLoading };
}
