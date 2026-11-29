import { invoke, isTauri } from "@tauri-apps/api/core";

const PREFIX = "imrabo.desktop.";

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  if (isTauri()) {
    try {
      const raw = await invoke<string | null>("read_app_data", {
        relativePath: `data/${key}.json`,
      });
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJson<T>(key: string, value: T): Promise<void> {
  const content = JSON.stringify(value, null, 2);

  if (isTauri()) {
    await invoke("write_app_data", {
      relativePath: `data/${key}.json`,
      content,
    });
    return;
  }

  localStorage.setItem(PREFIX + key, content);
}
