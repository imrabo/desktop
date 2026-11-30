import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { activateModelProfile, deleteModelProfile, listModelProfiles, saveModelProfile, setModelProfileEnabled } from "../services/modelService";
import type { ModelProfile } from "../types/model.types";

const QUERY_KEY = ["model-profiles"];
export function useModels() {
  return useQuery({ queryKey: QUERY_KEY, queryFn: listModelProfiles, staleTime: 30_000 });
}
export function useModelMutations() {
  const client = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: QUERY_KEY }),
      client.invalidateQueries({ queryKey: ["settings"] }),
    ]);
  };
  const save = useMutation({
    mutationFn: (profile: Partial<ModelProfile> & Pick<ModelProfile, "providerId" | "modelId" | "displayName">) => saveModelProfile(profile),
    onSuccess: refresh,
  });
  const activate = useMutation({ mutationFn: activateModelProfile, onSuccess: refresh });
  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setModelProfileEnabled(id, enabled),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: deleteModelProfile, onSuccess: refresh });
  return { save, activate, toggle, remove };
}
