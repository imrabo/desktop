import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listBuiltinTools, setBuiltinToolEnabled } from "../services/toolRegistry";

const QUERY_KEY = ["builtin-tools"];
export function useBuiltinTools() {
  return useQuery({ queryKey: QUERY_KEY, queryFn: listBuiltinTools, staleTime: 30_000 });
}
export function useSetBuiltinToolEnabled() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setBuiltinToolEnabled(id, enabled),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: QUERY_KEY }); },
  });
}
