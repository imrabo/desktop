import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  initializeWorkspace: vi.fn(),
  list: vi.fn(),
  read: vi.fn(),
  write: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/core/storage/tauri-filesystem", () => ({
  initializeWorkspace: mocks.initializeWorkspace,
}));
vi.mock("@/core/storage/markdown-store", () => ({
  markdownStore: {
    list: mocks.list,
    read: mocks.read,
    write: mocks.write,
    delete: mocks.delete,
  },
}));

import { memoryStore } from "./memoryStore";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.initializeWorkspace.mockResolvedValue({ root: "/workspace", memory: "/workspace/memory" });
  mocks.list.mockResolvedValue([{ path: "memory/MEMORY.md", name: "MEMORY.md", title: "MEMORY", content: "# Memory" }]);
  mocks.read.mockImplementation(async (path: string) => {
    if (path === "memory/MEMORY.md") return { path, name: "MEMORY.md", title: "MEMORY", content: "# Memory" };
    throw new Error("File not found");
  });
  mocks.write.mockImplementation(async (path: string, content: string) => ({ path, name: path.split("/").pop(), title: path.split("/").pop()?.replace(/\.md$/i, ""), content }));
  mocks.delete.mockResolvedValue(undefined);
});

describe("memory store", () => {
  it("initializes the managed workspace and creates the primary memory file when missing", async () => {
    mocks.list.mockResolvedValueOnce([]);
    await memoryStore.initialize();
    expect(mocks.initializeWorkspace).toHaveBeenCalledOnce();
    expect(mocks.write).toHaveBeenCalledWith("memory/MEMORY.md", expect.stringContaining("# ImRabo Memory"));
  });

  it("does not overwrite existing memory during initialization", async () => {
    await memoryStore.initialize();
    expect(mocks.write).not.toHaveBeenCalled();
  });

  it("lists memory documents after initialization", async () => {
    const documents = await memoryStore.list();
    expect(documents).toHaveLength(1);
    expect(documents[0].path).toBe("memory/MEMORY.md");
  });

  it("reads only memory-relative paths", async () => {
    await expect(memoryStore.get("outside/secret.md")).rejects.toThrow(/Invalid memory path/);
    await memoryStore.get("memory/MEMORY.md");
    expect(mocks.read).toHaveBeenCalledWith("memory/MEMORY.md");
  });

  it("creates normalized memory filenames", async () => {
    await memoryStore.create("Project Notes", "notes");
    expect(mocks.write).toHaveBeenCalledWith("memory/project-notes.md", "notes");
  });

  it("rejects duplicate memory documents", async () => {
    mocks.read.mockResolvedValueOnce({ path: "memory/project-notes.md" });
    await expect(memoryStore.create("Project Notes", "notes")).rejects.toThrow(/already exists/);
  });

  it("rejects empty memory titles", async () => {
    await expect(memoryStore.create(" !!! ", "notes")).rejects.toThrow(/title is required/);
  });

  it("updates only memory-relative paths", async () => {
    await expect(memoryStore.update("../outside.md", "bad")).rejects.toThrow(/Invalid memory path/);
    await memoryStore.update("memory/MEMORY.md", "updated");
    expect(mocks.write).toHaveBeenCalledWith("memory/MEMORY.md", "updated");
  });

  it("protects the primary MEMORY.md document from deletion", async () => {
    await expect(memoryStore.delete("memory/MEMORY.md")).rejects.toThrow(/cannot be deleted/);
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it("deletes a secondary memory document", async () => {
    await memoryStore.delete("memory/project-notes.md");
    expect(mocks.delete).toHaveBeenCalledWith("memory/project-notes.md");
  });

  it("rejects deleting paths outside the memory directory", async () => {
    await expect(memoryStore.delete("../outside.md")).rejects.toThrow(/Invalid memory path/);
    expect(mocks.delete).not.toHaveBeenCalled();
  });
});
