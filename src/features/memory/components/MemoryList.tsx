import type {  MemoryDocument } from "../types/memory.types";
import { MemoryItem } from "./MemoryItem";

export function MemoryList({ memories }: { memories: MemoryDocument[] }) {
  if (memories.length === 0) {
    return <p>No memories stored.</p>;
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {memories.map((memory) => (
        <MemoryItem key={memory.path} memory={memory} />
      ))}
    </div>
  );
}
