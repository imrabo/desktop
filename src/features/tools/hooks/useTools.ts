import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listAllTools, setToolEnabled } from "../services/toolRegistry";

const QUERY_KEY = ["tools"];
export function useTools() {
  return useQuery({ queryKey: QUERY_KEY, queryFn: listAllTools, staleTime: 30_000 });
}
export function useSetToolEnabled() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setToolEnabled(id, enabled),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: QUERY_KEY }),
        client.invalidateQueries({ queryKey: ["builtin-tools"] }),
        client.invalidateQueries({ queryKey: ["installed-connectors"] }),
      ]);
    },
  });
}
