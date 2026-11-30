import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSettings, updateSettings } from "../services/settingsService";
import type { Settings } from "../types/settings.types";

const QUERY_KEY = ["settings"];

export function useSettings() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: getSettings });

  const mutation = useMutation({
    mutationFn: (patch: Partial<Settings>) => updateSettings(patch),
    onSuccess: async (settings) => {
      client.setQueryData(QUERY_KEY, settings);
      await client.invalidateQueries({ queryKey: QUERY_KEY });
    },
  });

  return {
    settings: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    update: (patch: Partial<Settings>) => mutation.mutateAsync(patch),
    isSaving: mutation.isPending,
    saveError: mutation.error,
  };
}
