import { readJson, writeJson } from "@/core/storage/json-store";
import { getSettings, updateSettings } from "@/features/settings/services/settingsService";
import { getActiveProviderId, listProviders, setActiveProviderId } from "@/features/providers/services/providerService";
import { modelProfileSchema } from "../schemas/model.schema";
import type { ModelProfile } from "../types/model.types";

const STORAGE_KEY = "model-profiles";

function profileId(providerId: string, modelId: string): string {
  return `${providerId}::${encodeURIComponent(modelId)}`;
}

export async function listModelProfiles(): Promise<ModelProfile[]> {
  const stored = await readJson<ModelProfile[]>(STORAGE_KEY, []);
  if (stored.length > 0) return stored.map((item) => modelProfileSchema.parse(item));

  const providers = await listProviders();
  const now = new Date().toISOString();
  const migrated = providers
    .filter((provider) => provider.model.trim())
    .map((provider) => modelProfileSchema.parse({
      id: profileId(provider.id, provider.model),
      providerId: provider.id,
      modelId: provider.model,
      displayName: provider.model,
      enabled: true,
      contextWindow: 8192,
      maxOutputTokens: 2048,
      temperature: 0.7,
      topP: 1,
      frequencyPenalty: 0,
      presencePenalty: 0,
      stopSequences: [],
      streaming: true,
      toolCalling: true,
      systemPromptOverride: "",
      createdAt: now,
      updatedAt: now,
    }));
  if (migrated.length) await writeJson(STORAGE_KEY, migrated);
  return migrated;
}

export async function getModelProfile(id: string): Promise<ModelProfile | undefined> {
  return (await listModelProfiles()).find((profile) => profile.id === id);
}

export async function saveModelProfile(input: Partial<ModelProfile> & Pick<ModelProfile, "providerId" | "modelId" | "displayName">): Promise<ModelProfile> {
  const profiles = await listModelProfiles();
  const existing = input.id ? profiles.find((profile) => profile.id === input.id) : undefined;
  const now = new Date().toISOString();
  const profile = modelProfileSchema.parse({
    ...existing,
    ...input,
    id: input.id ?? profileId(input.providerId, input.modelId),
    enabled: input.enabled ?? existing?.enabled ?? true,
    contextWindow: input.contextWindow ?? existing?.contextWindow ?? 8192,
    maxOutputTokens: input.maxOutputTokens ?? existing?.maxOutputTokens ?? 2048,
    temperature: input.temperature ?? existing?.temperature ?? 0.7,
    topP: input.topP ?? existing?.topP ?? 1,
    frequencyPenalty: input.frequencyPenalty ?? existing?.frequencyPenalty ?? 0,
    presencePenalty: input.presencePenalty ?? existing?.presencePenalty ?? 0,
    stopSequences: input.stopSequences ?? existing?.stopSequences ?? [],
    streaming: input.streaming ?? existing?.streaming ?? true,
    toolCalling: input.toolCalling ?? existing?.toolCalling ?? true,
    systemPromptOverride: input.systemPromptOverride ?? existing?.systemPromptOverride ?? "",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  });
  await writeJson(STORAGE_KEY, [...profiles.filter((item) => item.id !== profile.id), profile]);
  return profile;
}

export async function setModelProfileEnabled(id: string, enabled: boolean): Promise<ModelProfile> {
  const profile = await getModelProfile(id);
  if (!profile) throw new Error("Model configuration not found.");
  if (!enabled && (await getSettings()).selectedModelConfigId === id) {
    throw new Error("Select another model before disabling the active model.");
  }
  return saveModelProfile({ ...profile, enabled });
}

export async function deleteModelProfile(id: string): Promise<void> {
  const settings = await getSettings();
  if (settings.selectedModelConfigId === id) throw new Error("Select another model before deleting the active model.");
  await writeJson(STORAGE_KEY, (await listModelProfiles()).filter((profile) => profile.id !== id));
}

export async function getActiveModelProfileId(): Promise<string | null> {
  const [settings, providerId, profiles] = await Promise.all([getSettings(), getActiveProviderId(), listModelProfiles()]);
  if (settings.selectedModelConfigId && profiles.some((profile) => profile.id === settings.selectedModelConfigId && profile.enabled)) {
    return settings.selectedModelConfigId;
  }
  return profiles.find((profile) => profile.providerId === providerId && profile.enabled)?.id
    ?? profiles.find((profile) => profile.enabled)?.id
    ?? null;
}

export async function activateModelProfile(id: string): Promise<void> {
  const profile = await getModelProfile(id);
  if (!profile || !profile.enabled) throw new Error("This model is not available.");
  const providers = await listProviders();
  const provider = providers.find((item) => item.id === profile.providerId);
  if (!provider) throw new Error("The model's provider no longer exists.");
  await setActiveProviderId(provider.id);
  await updateSettings({ selectedProviderId: provider.id, selectedModelConfigId: id });
}

export async function resolveModelProfile(id?: string): Promise<{ profile: ModelProfile | null; provider: Awaited<ReturnType<typeof listProviders>>[number] }> {
  const [profiles, providers, selectedId, activeProviderId] = await Promise.all([
    listModelProfiles(),
    listProviders(),
    id ? Promise.resolve(id) : getActiveModelProfileId(),
    getActiveProviderId(),
  ]);
  const profile = profiles.find((item) => item.id === selectedId && item.enabled)
    ?? profiles.find((item) => item.providerId === activeProviderId && item.enabled)
    ?? null;
  const providerId = profile?.providerId ?? activeProviderId;
  const provider = providers.find((item) => item.id === providerId) ?? providers.find((item) => item.configured) ?? providers[0];
  if (!provider) throw new Error("No AI provider configured.");
  if (!provider.baseUrl) throw new Error("Provider base URL is missing.");
  if (!(profile?.modelId ?? provider.model)) throw new Error(`Select a model for ${provider.name} in Models.`);
  return { profile, provider: profile ? { ...provider, model: profile.modelId } : provider };
}
