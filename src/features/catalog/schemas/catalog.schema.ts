import { z } from "zod";

export const catalogEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(128),
  name: z.string().min(1).max(120),
  description: z.string().default(""),
  category: z.string().optional(),
  version: z.string().default("1.0.0"),
  manifest: z.string().min(1).max(300),
  type: z.enum(["mcp", "api", "builtin"]).optional(),
}).passthrough();

export const connectorManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1),
  description: z.string().optional(),
  version: z.string().optional(),
  type: z.enum(["mcp", "api", "builtin"]).optional(),
  executorId: z.string().regex(/^[a-zA-Z0-9._:-]{1,128}$/).optional(),
  transport: z.string().optional(),
  endpoint: z.string().optional(),
  connection: z.object({ baseUrl: z.string().optional(), endpoint: z.string().optional(), transport: z.string().optional() }).passthrough().optional(),
  auth: z.record(z.string(), z.unknown()).optional(),
  authentication: z.record(z.string(), z.unknown()).optional(),
  tools: z.array(z.record(z.string(), z.unknown())).optional(),
}).passthrough();

export const subAgentManifestSchema = z.object({
  schema_version: z.number().int().optional(),
  type: z.literal("sub-agent"),
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  version: z.string().default("1.0.0"),
  instructions: z.string().min(1).max(20_000),
  llm: z.object({ mode: z.literal("inherit").default("inherit") }).passthrough().optional(),
  capabilities: z.array(z.string()).default([]),
  dependencies: z.object({
    connectors: z.array(z.object({ id: z.string(), required: z.boolean().default(false) })).default([]),
    builtin: z.array(z.string()).default([]),
  }).passthrough().optional(),
  memory: z.object({ mode: z.enum(["shared", "isolated", "hybrid"]).default("hybrid") }).passthrough().optional(),
  execution: z.object({
    max_iterations: z.number().int().min(1).max(100).default(15),
    timeout_seconds: z.number().int().min(5).max(600).default(120),
    max_delegation_depth: z.literal(0).default(0),
  }).passthrough().optional(),
  permissions: z.object({ allowed_actions: z.array(z.string()).default([]) }).passthrough().optional(),
}).passthrough();

export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
export type ConnectorManifest = z.infer<typeof connectorManifestSchema>;
export type SubAgentManifest = z.infer<typeof subAgentManifestSchema>;
