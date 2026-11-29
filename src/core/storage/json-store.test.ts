import { beforeEach, describe, expect, it, vi } from "vitest";

const { invoke, isTauri } = vi.hoisted(() => ({
  invoke: vi.fn(),
  isTauri: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke, isTauri }));

import { readJson, writeJson } from "./json-store";

describe("desktop JSON storage", () => {
  beforeEach(() => {
    const records = new Map<string, string>();

    vi.stubGlobal("localStorage", {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => {
        records.set(key, String(value));
      },
      removeItem: (key: string) => {
        records.delete(key);
      },
      clear: () => records.clear(),
    });

    invoke.mockReset();
    isTauri.mockReset();
    isTauri.mockReturnValue(false);
  });

  it("returns the fallback for missing browser records", async () => {
    await expect(readJson("missing", { value: 1 })).resolves.toEqual({
      value: 1,
    });
  });

  it("persists and reads browser records", async () => {
    await writeJson("settings", { theme: "dark" });

    await expect(
      readJson("settings", { theme: "light" }),
    ).resolves.toEqual({ theme: "dark" });
  });

  it("uses the native app-data commands in Tauri", async () => {
    isTauri.mockReturnValue(true);
    invoke
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(JSON.stringify({ enabled: true }));

    await expect(
      readJson("flags", { enabled: false }),
    ).resolves.toEqual({ enabled: false });

    await writeJson("flags", { enabled: true });

    expect(invoke).toHaveBeenNthCalledWith(1, "read_app_data", {
      relativePath: "data/flags.json",
    });
    expect(invoke).toHaveBeenNthCalledWith(2, "write_app_data", {
      relativePath: "data/flags.json",
      content: JSON.stringify({ enabled: true }, null, 2),
    });

    await expect(
      readJson("flags", { enabled: false }),
    ).resolves.toEqual({ enabled: true });
  });
});
