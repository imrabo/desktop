import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/core/storage/json-store", () => {
  let state: unknown[] = [];
  return {
    readJson: vi.fn(async (_key: string, fallback: unknown[]) => state.length ? state : fallback),
    writeJson: vi.fn(async (_key: string, value: unknown[]) => { state = value; }),
    __reset: () => { state = []; },
  };
});
import { deleteAgent, listAgents, saveAgent } from "./agentService";
import * as storage from "@/core/storage/json-store";
describe("agent persistence", () => {
  beforeEach(() => { (storage as unknown as { __reset: () => void }).__reset(); });
  it("creates, lists, updates and deletes an agent", async () => {
    const created = await saveAgent({ name: "Research", description: "Research agent", model: "gpt-test", enabledTools: [] });
    expect((await listAgents()).some((agent) => agent.id === created.id)).toBe(true);
    await saveAgent({ ...created, name: "Updated" });
    expect((await listAgents()).find((agent) => agent.id === created.id)?.name).toBe("Updated");
    await deleteAgent(created.id);
    expect((await listAgents()).some((agent) => agent.id === created.id)).toBe(false);
  });
  it("protects the primary agent from deletion", async () => { await expect(deleteAgent("default")).rejects.toThrow("cannot be deleted"); });
});
