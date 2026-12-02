import { z } from "zod";
import type { Agent } from "../types/agent.types";

export const agentSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(100),
  description: z.string().max(10_000),
  model: z.string().min(1).max(200),
  modelProfileId: z.string().min(1).max(160).optional(),
  enabledTools: z.array(z.string().min(1).max(128)).default([]),
  enabledConnectorToolIds: z.array(z.string().min(1).max(128)).optional(),
  toolSelectionConfigured: z.boolean().optional(),
  enabled: z.boolean().optional(),
  instructions: z.string().max(20_000).optional(),
  systemPrompt: z.string().max(30_000).optional(),
  useGlobalSystemPrompt: z.boolean().optional(),
  capabilities: z.array(z.string()).optional(),
  requiredConnectorIds: z.array(z.string()).optional(),
  optionalConnectorIds: z.array(z.string()).optional(),
  builtinDependencies: z.array(z.string()).optional(),
  memoryMode: z.enum(["shared", "isolated", "hybrid"]).optional(),
  maxIterations: z.number().int().min(1).max(100).optional(),
  maxDelegationDepth: z.number().int().min(0).max(5).optional(),
  maxToolRounds: z.number().int().min(1).max(8).optional(),
  maxToolCalls: z.number().int().min(1).max(16).optional(),
  timeoutSeconds: z.number().int().min(5).max(600).optional(),
  version: z.string().optional(),
  marketplaceManaged: z.boolean().optional(),
  catalogId: z.string().optional(),
});

export type AgentSchema = z.infer<typeof agentSchema>;

export function isAgent(value: unknown): value is Agent {
  return agentSchema.safeParse(value).success;
}
