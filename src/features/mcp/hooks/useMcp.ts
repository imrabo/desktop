import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteMcpServer, listMcpServers, saveMcpServer, connectMcpServer } from "../services/mcpService";
import type { McpServer } from "../types/mcp.types";

export const mcpQueryKeys = {
  all: ["mcp"] as const,
  servers: () => [...mcpQueryKeys.all, "servers"] as const,
};

export function useMcp() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: mcpQueryKeys.servers(),
    queryFn: listMcpServers,
  });

  const save = useMutation({
    mutationFn: saveMcpServer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mcpQueryKeys.servers() });
    },
  });
  const remove = useMutation({
    mutationFn: deleteMcpServer,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: mcpQueryKeys.servers() });
    },
  });
  const connect = useMutation({ mutationFn: connectMcpServer });

  return {
    servers: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    save,
    remove,
    connect,
  };
}
