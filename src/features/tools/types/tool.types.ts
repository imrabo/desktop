export type ToolCategory = "Workspace" | "Productivity" | "Agents" | "System" | "Connectors" | "Memory" | "Web" | "Browser" | "Coding" | "Knowledge" | "Network";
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
  outputSchema?: Record<string, unknown>;
  source?: "builtin" | "connector";
  connectorId?: string;
  connectorToolName?: string;
}
export interface BuiltinToolSettings { enabledById: Record<string, boolean>; }
export interface ToolExecutionContext { allowAgentDelegation?: boolean; }
