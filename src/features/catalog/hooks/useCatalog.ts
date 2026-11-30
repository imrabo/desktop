import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { connectConnector, listInstalledConnectors, saveConnectorSecret, setConnectorEnabled, setConnectorToolEnabled } from "../services/connectorRuntime";
import { fetchCatalog, fetchCatalogManifest, installCatalogItem, listInstalledCatalogItems, uninstallCatalogItem } from "../catalogService";
import type { CatalogEntry, CatalogKind } from "../types/catalog.types";

export function useCatalog(kind: CatalogKind) {
  const client = useQueryClient();

  const catalog = useQuery({
    queryKey: ["public-catalog", kind],
    queryFn: () => fetchCatalog(kind),
    staleTime: 5 * 60_000,
  });

  const installed = useQuery({
    queryKey: ["installed-catalog", kind],
    queryFn: () => listInstalledCatalogItems(kind),
  });

  const connectorConfig = useQuery({
    queryKey: ["installed-connectors"],
    queryFn: listInstalledConnectors,
    enabled: kind === "connectors",
  });

  const refresh = async () => {
    const invalidations = [
      client.invalidateQueries({ queryKey: ["installed-catalog", kind] }),
      client.invalidateQueries({ queryKey: ["installed-connectors"] }),
      client.invalidateQueries({ queryKey: ["builtin-tools"] }),
    ];
    if (kind === "agents") {
      invalidations.push(client.invalidateQueries({ queryKey: ["agents"] }));
    }
    await Promise.all(invalidations);
  };

  const install = useMutation({
    mutationFn: async ({ entry, category }: { entry: CatalogEntry; category?: string }) =>
      installCatalogItem(kind, await fetchCatalogManifest(kind, entry), category),
    onSuccess: refresh,
  });

  const uninstall = useMutation({
    mutationFn: (id: string) => uninstallCatalogItem(kind, id),
    onSuccess: refresh,
  });

  const connect = useMutation({
    mutationFn: connectConnector,
    onSuccess: refresh,
  });

  const saveCredential = useMutation({
    mutationFn: ({ secretRef, value }: { secretRef: string; value: string }) =>
      saveConnectorSecret(secretRef, value),
    onSuccess: refresh,
  });

  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      setConnectorEnabled(id, enabled),
    onSuccess: refresh,
  });

  const toggleTool = useMutation({
    mutationFn: ({ connectorId, toolName, enabled }: { connectorId: string; toolName: string; enabled: boolean }) =>
      setConnectorToolEnabled(connectorId, toolName, enabled),
    onSuccess: refresh,
  });

  return { catalog, installed, connectorConfig, install, uninstall, connect, toggle, toggleTool, saveCredential };
}
