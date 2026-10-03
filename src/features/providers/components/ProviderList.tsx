import type { Provider } from "../types/provider.types";
import { ProviderCard } from "./ProviderCard";

export function ProviderList({
  providers,
  activeProviderId,
  onActivate,
}: {
  providers: Provider[];
  activeProviderId: string | null;
  onActivate: (id: string) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {providers.map((provider) => (
        <ProviderCard
          key={provider.id}
          provider={provider}
          active={provider.id === activeProviderId}
          onActivate={() => onActivate(provider.id)}
        />
      ))}
    </div>
  );
}
