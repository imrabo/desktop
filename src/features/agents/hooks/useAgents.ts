import { useEffect, useState } from "react";
import { listAgents } from "../services/agentService";
import type { Agent } from "../types/agent.types";

export function useAgents() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    listAgents()
      .then(setAgents)
      .finally(() => setIsLoading(false));
  }, []);

  return { agents, isLoading };
}
