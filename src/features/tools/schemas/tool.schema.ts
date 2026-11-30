import { z } from "zod";

export const emptyInputSchema = z.object({}).strict();
export const formatJsonInputSchema = z.object({
  json: z.string().min(1).max(100_000),
}).strict();
export const textStatisticsInputSchema = z.object({
  text: z.string().max(100_000),
}).strict();

export const listMemoryInputSchema = emptyInputSchema;
export const readMemoryInputSchema = z.object({
  path: z.string().min(1).max(500),
}).strict();
export const searchMemoriesInputSchema = z.object({
  query: z.string().min(1).max(200),
  maxResults: z.number().int().min(1).max(50).default(20),
}).strict();
export const createMemoryInputSchema = z.object({
  title: z.string().min(1).max(120),
  content: z.string().max(100_000).default(""),
}).strict();
export const updateMemoryInputSchema = z.object({
  path: z.string().min(1).max(500),
  content: z.string().max(100_000),
}).strict();
export const deleteMemoryInputSchema = z.object({
  path: z.string().min(1).max(500),
}).strict();

export const calculatorInputSchema = z.object({
  expression: z.string().min(1).max(300),
}).strict();
export const readFileInputSchema = z.object({
  path: z.string().min(1).max(500),
}).strict();
export const writeFileInputSchema = z.object({
  path: z.string().min(1).max(500),
  content: z.string().max(1_000_000),
}).strict();
export const listDirectoryInputSchema = z.object({
  path: z.string().max(500).default(""),
}).strict();
export const searchWorkspaceInputSchema = z.object({
  query: z.string().min(1).max(200),
  path: z.string().max(500).default(""),
  maxResults: z.number().int().min(1).max(50).default(20),
}).strict();
export const runAgentInputSchema = z.object({
  agentId: z.string().min(1).max(128),
  prompt: z.string().min(1).max(20_000),
}).strict();

export type CalculatorInput = z.infer<typeof calculatorInputSchema>;
export type ReadFileInput = z.infer<typeof readFileInputSchema>;
export type WriteFileInput = z.infer<typeof writeFileInputSchema>;
export type ListDirectoryInput = z.infer<typeof listDirectoryInputSchema>;
export type SearchWorkspaceInput = z.infer<typeof searchWorkspaceInputSchema>;
export type RunAgentInput = z.infer<typeof runAgentInputSchema>;

export type ReadMemoryInput = z.infer<typeof readMemoryInputSchema>;
export type SearchMemoriesInput = z.infer<typeof searchMemoriesInputSchema>;
export type CreateMemoryInput = z.infer<typeof createMemoryInputSchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemoryInputSchema>;
export type DeleteMemoryInput = z.infer<typeof deleteMemoryInputSchema>;
