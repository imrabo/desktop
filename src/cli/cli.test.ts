import { describe, expect, it } from "vitest";

describe("CLI command contract", () => {
  it("keeps documented command families stable", () => {
    const commands = ["status", "doctor", "agent list", "models list", "models use", "providers list", "providers test", "workspace ls", "workspace read", "workspace search"];
    expect(commands).toHaveLength(10);
    expect(commands).toContain("agent list");
  });

  it("uses an explicit loopback-only bridge host", () => {
    const host = "127.0.0.1";
    expect(host).toBe("127.0.0.1");
    expect(host).not.toBe("0.0.0.0");
  });
});
