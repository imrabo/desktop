import { memoryStore } from "./memoryStore";

export const memoryService = {
  list: () => memoryStore.list(),

  get: (path: string) =>
    memoryStore.get(path),

  create: (
    title: string,
    content: string,
  ) =>
    memoryStore.create(title, content),

  update: (
    path: string,
    content: string,
  ) =>
    memoryStore.update(path, content),

  delete: (path: string) =>
    memoryStore.delete(path),
};
// import type { Memory } from "../types/memory.types";

// const memories: Memory[] = [];

// export async function listMemories(): Promise<Memory[]> {
//   return memories;
// }

// export async function createMemory(
//   content: string,
// ): Promise<Memory> {
//   const memory: Memory = {
//     id: crypto.randomUUID(),
//     content,
//     kind: "fact",
//     createdAt: new Date().toISOString(),
//   };

//   memories.push(memory);
//   return memory;
// }
