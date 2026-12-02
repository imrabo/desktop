import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  storage: new Map<string, unknown>(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
  isTauri: () => false,
}));

vi.mock("@/core/storage/json-store", () => ({
  readJson: vi.fn(async (key: string, fallback: unknown) =>
    mocks.storage.has(key) ? mocks.storage.get(key) : fallback,
  ),
  writeJson: vi.fn(async (key: string, value: unknown) => {
    mocks.storage.set(key, value);
  }),
}));

import {
  connectConnector,
  executeConnectorTool,
  installConnector,
  registerConnectorExecutor,
} from "./connectorRuntime";

describe("registered connector executors", () => {
  beforeEach(() => {
    mocks.storage.clear();
  });

  it("installs, discovers, and executes a connector through its registered executor", async () => {
    const executor = {
      discover: vi.fn(async () => [{
        name: "inspect",
        description: "Inspect a supplied value.",
        inputSchema: {
          type: "object",
          properties: { value: { type: "string" } },
          required: ["value"],
          additionalProperties: false,
        },
      }]),
      execute: vi.fn(async (_manifest: unknown, toolName: string, args: Record<string, unknown>) => ({
        toolName,
        inspected: args.value,
      })),
    };
    const unregister = registerConnectorExecutor("test.executor", executor);

    try {
      await installConnector({
        id: "sample-connector",
        name: "Sample connector",
        executorId: "test.executor",
      });

      const connected = await connectConnector("sample-connector");
      expect(connected.connected).toBe(true);
      expect(connected.runtimeTools.map((tool) => tool.name)).toEqual(["inspect"]);

      const rawResult = await executeConnectorTool(
        "sample-connector__inspect",
        JSON.stringify({ value: "test-value" }),
      );

      expect(JSON.parse(rawResult)).toEqual({
        toolName: "inspect",
        inspected: "test-value",
      });
      expect(executor.discover).toHaveBeenCalledTimes(1);
      expect(executor.execute).toHaveBeenCalledTimes(1);
    } finally {
      unregister();
    }
  });

  it("rejects a connector when its declared executor is not registered", async () => {
    await installConnector({
      id: "missing-executor",
      name: "Missing executor",
      executorId: "not.registered",
    });

    await expect(connectConnector("missing-executor"))
      .rejects.toThrow(/not registered in this runtime/);
  });
});
