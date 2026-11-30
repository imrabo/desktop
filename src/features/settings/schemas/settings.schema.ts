import { z } from "zod";
import type { Settings } from "../types/settings.types";

export const settingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).default("system"),
  selectedProviderId: z.string().nullable().default(null),
  selectedAgentId: z.string().nullable().default(null),
  selectedModelConfigId: z.string().nullable().default(null),
  systemPrompt: z.string().max(30_000).default(""),
  systemPromptEnabled: z.boolean().default(true),
  toolCallingEnabled: z.boolean().default(true),
  toolCallingMaxRounds: z.number().int().min(1).max(8).default(4),
  toolCallingMaxCalls: z.number().int().min(1).max(16).default(8),
});

export function isSettings(value: unknown): value is Settings {
  return settingsSchema.safeParse(value).success;
}
