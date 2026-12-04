export type MemoryKind = "fact" | "preference" | "conversation";

export interface Memory {
  id: string;
  content: string;
  kind: MemoryKind;
  createdAt: string;
}

export interface MemoryDocument {
  path: string;
  name: string;
  title: string;
  content: string;
}
