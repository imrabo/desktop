import type { Settings } from "../types/settings.types";

export function isSettings(value: unknown): value is Settings {
  if (!value || typeof value !== "object") return false;
  const settings = value as Record<string, unknown>;

  return (
    (settings.theme === "system" ||
      settings.theme === "light" ||
      settings.theme === "dark") &&
    (typeof settings.selectedProviderId === "string" ||
      settings.selectedProviderId === null) &&
    (typeof settings.selectedAgentId === "string" ||
      settings.selectedAgentId === null)
  );
}
