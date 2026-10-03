import { useState } from "react";
import { ProviderForm } from "../components/ProviderForm";
import { ProviderList } from "../components/ProviderList";
import { useProviders } from "../hooks/useProviders";
import type { Provider } from "../types/provider.types";

export default function ProvidersPage() {
  const { providers, activeProviderId, activate, isLoading, refresh } = useProviders();
  const [editing, setEditing] = useState<Provider | null>(null);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold not-italic">Providers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect ImRabo to LM Studio, OpenAI, or any OpenAI-compatible API.
        </p>
      </header>

      {isLoading ? (
        <div className="rounded-xl border p-6 text-sm text-muted-foreground">Loading providers…</div>
      ) : (
        <ProviderList providers={providers} activeProviderId={activeProviderId} onActivate={activate} />
      )}

      <ProviderForm provider={editing} onSaved={() => { setEditing(null); void refresh(); }} />

      <div className="rounded-xl border p-4">
        <h2 className="font-medium">Existing configurations</h2>
        <div className="mt-3 space-y-2">
          {providers.map((provider) => (
            <button
              key={provider.id}
              type="button"
              className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted/50"
              onClick={() => setEditing(provider)}
            >
              <span>{provider.name}</span>
              <span className="text-xs text-muted-foreground">Edit</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
