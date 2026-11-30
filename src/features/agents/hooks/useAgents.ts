import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteAgent, listAgents, saveAgent } from "../services/agentService";
import type { Agent } from "../types/agent.types";

const QUERY_KEY = ["agents"];
export function useAgents() {
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: listAgents });
  return {
    agents: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    query,
  };
}
export function useSaveAgentMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (agent: Omit<Agent, "id"> & { id?: string }) => saveAgent(agent),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: QUERY_KEY }); },
  });
}
export function useDeleteAgentMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteAgent,
    onSuccess: async () => { await client.invalidateQueries({ queryKey: QUERY_KEY }); },
  });
}
