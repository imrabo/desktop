import { readJson, writeJson } from "@/core/storage/json-store";
import type { Settings } from "../types/settings.types";

const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  selectedProviderId: null,
  selectedAgentId: null,
};

export async function getSettings(): Promise<Settings> {
  return readJson("settings", DEFAULT_SETTINGS);
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const settings = { ...(await getSettings()), ...patch };
  await writeJson("settings", settings);
  return settings;
}
