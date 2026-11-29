import { beforeEach, describe, expect, it, vi } from "vitest";
const { invoke, isTauri } = vi.hoisted(() => ({ invoke: vi.fn(), isTauri: vi.fn() }));
vi.mock("@tauri-apps/api/core", () => ({ invoke, isTauri }));
import { readJson, writeJson } from "./json-store";
describe("desktop JSON storage", () => {
  beforeEach(() => { localStorage.clear(); invoke.mockReset(); isTauri.mockReset(); isTauri.mockReturnValue(false); });
  it("returns the fallback for missing browser records", async () => { expect(await readJson("missing", { value: 1 })).toEqual({ value: 1 }); });
  it("persists and reads browser records", async () => { await writeJson("settings", { theme: "dark" }); expect(await readJson("settings", { theme: "light" })).toEqual({ theme: "dark" }); });
  it("uses the native app-data commands in Tauri", async () => {
    isTauri.mockReturnValue(true); invoke.mockResolvedValueOnce(null).mockResolvedValueOnce(undefined).mockResolvedValueOnce(JSON.stringify({ enabled: true }));
    expect(await readJson("flags", { enabled: false })).toEqual({ enabled: false });
    await writeJson("flags", { enabled: true });
    expect(invoke).toHaveBeenNthCalledWith(1, "read_app_data", { relativePath: "data/flags.json" });
    expect(invoke).toHaveBeenNthCalledWith(2, "write_app_data", { relativePath: "data/flags.json", content: JSON.stringify({ enabled: true }, null, 2) });
    expect(await readJson("flags", { enabled: false })).toEqual({ enabled: true });
  });
});
