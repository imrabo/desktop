import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteProvider,
  getActiveProviderId,
  listProviders,
  saveProvider,
  setActiveProviderId,
} from "../services/providerService";
import type { Provider } from "../types/provider.types";

export const providerQueryKeys = {
  all: ["providers"] as const,
  list: () => [...providerQueryKeys.all, "list"] as const,
  active: () => [...providerQueryKeys.all, "active"] as const,
};

export function useProviders() {
  const client = useQueryClient();
  const providersQuery = useQuery({
    queryKey: providerQueryKeys.list(),
    queryFn: listProviders,
  });
  const activeQuery = useQuery({
    queryKey: providerQueryKeys.active(),
    queryFn: getActiveProviderId,
  });

  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: providerQueryKeys.list() }),
      client.invalidateQueries({ queryKey: providerQueryKeys.active() }),
    ]);
  };

  const save = useMutation({
    mutationFn: saveProvider,
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: deleteProvider,
    onSuccess: refresh,
  });
  const activate = useMutation({
    mutationFn: setActiveProviderId,
    onSuccess: refresh,
  });

  const providers = providersQuery.data ?? [];
  const activeProviderId = activeQuery.data ?? null;

  return {
    providers,
    activeProviderId,
    activeProvider: providers.find((provider: Provider) => provider.id === activeProviderId) ?? null,
    isLoading: providersQuery.isLoading || activeQuery.isLoading,
    error: providersQuery.error ?? activeQuery.error,
    refresh,
    save,
    remove,
    activate: (id: string) => activate.mutateAsync(id),
  };
}
