export type ToolCategory = "Workspace" | "Productivity" | "Agents" | "System" | "Connectors" | "Memory" | "Web" | "Browser" | "Coding" | "Knowledge" | "Network";

export interface ToolConnectorDefinition {
  id: string;
  connectorId: string;
  executorId: string;
  connectorToolName?: string;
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
}

/** @deprecated Use ToolConnectorDefinition. Retained for compatibility with existing imports. */
export type BuiltinToolDefinition = ToolConnectorDefinition;
export interface BuiltinToolSettings { enabledById: Record<string, boolean>; }
export interface ToolExecutionContext { allowAgentDelegation?: boolean; }
