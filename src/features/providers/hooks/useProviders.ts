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
    null,
  );
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const [nextProviders, nextActiveProviderId] = await Promise.all([
        listProviders(),
        getActiveProviderId(),
      ]);
      setProviders(nextProviders);
      setActiveProviderIdState(nextActiveProviderId);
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

  const activate = useCallback(async (id: string) => {
    await setActiveProviderId(id);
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
