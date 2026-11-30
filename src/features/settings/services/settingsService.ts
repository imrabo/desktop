import { readJson, writeJson } from "@/core/storage/json-store";
import { settingsSchema } from "../schemas/settings.schema";
import type { Settings } from "../types/settings.types";

const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  selectedProviderId: null,
  selectedAgentId: null,
  selectedModelConfigId: null,
  systemPrompt: "",
  systemPromptEnabled: true,
  toolCallingEnabled: true,
  toolCallingMaxRounds: 4,
  toolCallingMaxCalls: 8,
};

export async function getSettings(): Promise<Settings> {
  const stored = await readJson<Partial<Settings>>("settings", {});
  return settingsSchema.parse({ ...DEFAULT_SETTINGS, ...stored });
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const settings = settingsSchema.parse({ ...(await getSettings()), ...patch });
  await writeJson("settings", settings);
  window.dispatchEvent(new Event("imrabo:settings-changed"));
  return settings;
}
