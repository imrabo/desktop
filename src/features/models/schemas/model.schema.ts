import { z } from "zod";

export const modelProfileSchema = z.object({
  id: z.string().min(1).max(160),
  providerId: z.string().min(1).max(128),
  modelId: z.string().min(1).max(300),
  displayName: z.string().min(1).max(120),
  enabled: z.boolean().default(true),
  contextWindow: z.number().int().min(256).max(2_000_000).default(8192),
  maxOutputTokens: z.number().int().min(1).max(500_000).default(2048),
  temperature: z.number().min(0).max(2).default(0.7),
  topP: z.number().min(0).max(1).default(1),
  frequencyPenalty: z.number().min(-2).max(2).default(0),
  presencePenalty: z.number().min(-2).max(2).default(0),
  seed: z.number().int().nullable().optional(),
  stopSequences: z.array(z.string().max(200)).max(8).default([]),
  streaming: z.boolean().default(true),
  toolCalling: z.boolean().default(true),
  systemPromptOverride: z.string().max(30_000).default(""),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ModelProfileInput = z.input<typeof modelProfileSchema>;
