export type ToolCategory = "Workspace" | "Productivity" | "Agents" | "System";
export interface BuiltinToolDefinition {
  id: string;
  name: string;
  description: string;
  category: ToolCategory;
  permission: string;
  available: boolean;
  availabilityReason?: string;
  defaultEnabled: boolean;
  enabled: boolean;
  parameters: Record<string, unknown>;
}
export interface BuiltinToolSettings { enabledById: Record<string, boolean>; }
export interface ToolExecutionContext { allowAgentDelegation?: boolean; }
