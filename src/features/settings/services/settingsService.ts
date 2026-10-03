import type { Settings } from "../types/settings.types";

let settings: Settings = {
  theme: "system",
  selectedProviderId: null,
  selectedAgentId: null,
};

export async function getSettings(): Promise<Settings> {
  return settings;
}

export async function updateSettings(
  patch: Partial<Settings>,
): Promise<Settings> {
  settings = { ...settings, ...patch };
  return settings;
}
