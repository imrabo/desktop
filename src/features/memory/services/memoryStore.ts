import { markdownStore } from "@/core/storage/markdown-store";
import { initializeWorkspace } from "@/core/storage/tauri-filesystem";
import type { MemoryDocument } from "../types";



const MEMORY_DIRECTORY = "memory";

function normalizeFileName(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/\.md$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const memoryStore = {
  async initialize(): Promise<void> {
    await initializeWorkspace();
    const documents =
      await markdownStore.list(MEMORY_DIRECTORY);

    if (documents.length > 0) {
      return;
    }

    await markdownStore.write(
      `${MEMORY_DIRECTORY}/MEMORY.md`,
      `# ImRabo Memory

## Important Information

## Preferences

## Projects

`,
    );
  },

  async list(): Promise<MemoryDocument[]> {
    await this.initialize();

    return markdownStore.list(MEMORY_DIRECTORY);
  },

  async get(path: string): Promise<MemoryDocument> {
    if (!path.startsWith(`${MEMORY_DIRECTORY}/`)) {
      throw new Error("Invalid memory path.");
    }

    return markdownStore.read(path);
  },

  async create(
    title: string,
    content = "",
  ): Promise<MemoryDocument> {
    const filename = normalizeFileName(title);

    if (!filename) {
      throw new Error("Memory title is required.");
    }

    const path = `${MEMORY_DIRECTORY}/${filename}.md`;

    const existing = await this.exists(path);

    if (existing) {
      throw new Error(
        `Memory already exists: ${title}`,
      );
    }

    return markdownStore.write(path, content);
  },

  async update(
    path: string,
    content: string,
  ): Promise<MemoryDocument> {
    if (!path.startsWith(`${MEMORY_DIRECTORY}/`)) {
      throw new Error("Invalid memory path.");
    }

    return markdownStore.write(path, content);
  },

  async delete(path: string): Promise<void> {
    if (!path.startsWith(`${MEMORY_DIRECTORY}/`)) {
      throw new Error("Invalid memory path.");
    }

    if (path === `${MEMORY_DIRECTORY}/MEMORY.md`) {
      throw new Error(
        "MEMORY.md is the primary memory file and cannot be deleted.",
      );
    }

    await markdownStore.delete(path);
  },

  async exists(path: string): Promise<boolean> {
    try {
      await markdownStore.read(path);
      return true;
    } catch {
      return false;
    }
  },
};
