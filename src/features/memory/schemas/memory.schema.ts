import type { Memory } from "../types/memory.types";

export function isMemory(value: unknown): value is Memory {
  if (!value || typeof value !== "object") return false;
  const memory = value as Record<string, unknown>;

  return (
    typeof memory.id === "string" &&
    typeof memory.content === "string" &&
    typeof memory.kind === "string" &&
    typeof memory.createdAt === "string"
  );
}
