import { CatalogPanel } from "@/features/catalog/CatalogPanel";

export default function ConnectorsPage() {
  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl p-6 md:p-8">
        <CatalogPanel kind="connectors" />
      </div>
    </main>
  );
}
