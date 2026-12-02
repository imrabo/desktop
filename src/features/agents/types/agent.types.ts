export interface Agent {
  id: string;
  name: string;
  description: string;
  model: string;
  modelProfileId?: string;
  enabledTools: string[];
  enabledConnectorToolIds?: string[];
  toolSelectionConfigured?: boolean;
  enabled?: boolean;
  instructions?: string;
  systemPrompt?: string;
  useGlobalSystemPrompt?: boolean;
  capabilities?: string[];
  requiredConnectorIds?: string[];
  optionalConnectorIds?: string[];
  builtinDependencies?: string[];
  memoryMode?: "shared" | "isolated" | "hybrid";
  maxIterations?: number;
  maxDelegationDepth?: number;
  maxToolRounds?: number;
  maxToolCalls?: number;
  timeoutSeconds?: number;
  version?: string;
  marketplaceManaged?: boolean;
  catalogId?: string;
}
