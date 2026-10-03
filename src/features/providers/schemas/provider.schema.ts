import type { Provider } from "../types/provider.types";

export function isProvider(value: unknown): value is Provider {
  if (!value || typeof value !== "object") return false;
  const provider = value as Record<string, unknown>;

  return (
    typeof provider.id === "string" &&
    typeof provider.name === "string" &&
    typeof provider.kind === "string" &&
    typeof provider.configured === "boolean"
  );
}
