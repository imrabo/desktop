import { useEffect, useState } from "react";
import { getSettings, updateSettings } from "../services/settingsService";
import type { Settings } from "../types/settings.types";

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  async function update(patch: Partial<Settings>) {
    const next = await updateSettings(patch);
    setSettings(next);
  }

  return { settings, update };
}
