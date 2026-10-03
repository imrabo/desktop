import { useCallback, useEffect, useState } from "react";
import {
  getActiveProviderId,
  listProviders,
  setActiveProviderId,
} from "../services/providerService";
import type { Provider } from "../types/provider.types";

export function useProviders() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [activeProviderId, setActiveProviderIdState] = useState<string | null>(
    getActiveProviderId(),
  );
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      setProviders(await listProviders());
      setActiveProviderIdState(getActiveProviderId());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const handler = () => void refresh();
    window.addEventListener("imrabo:providers-changed", handler);
    window.addEventListener("imrabo:provider-changed", handler);
    return () => {
      window.removeEventListener("imrabo:providers-changed", handler);
      window.removeEventListener("imrabo:provider-changed", handler);
    };
  }, [refresh]);

  const activate = useCallback((id: string) => {
    setActiveProviderId(id);
    setActiveProviderIdState(id);
  }, []);

  return {
    providers,
    activeProviderId,
    activeProvider:
      providers.find((provider) => provider.id === activeProviderId) ?? null,
    isLoading,
    refresh,
    activate,
  };
}
