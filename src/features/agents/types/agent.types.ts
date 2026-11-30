export interface Agent {
  id: string;
  name: string;
  description: string;
  model: string;
  enabledTools: string[];
  enabled?: boolean;
  instructions?: string;
  capabilities?: string[];
  requiredConnectorIds?: string[];
  optionalConnectorIds?: string[];
  builtinDependencies?: string[];
  memoryMode?: "shared" | "isolated" | "hybrid";
  maxIterations?: number;
  maxDelegationDepth?: number;
  timeoutSeconds?: number;
  version?: string;
  marketplaceManaged?: boolean;
  catalogId?: string;
}
