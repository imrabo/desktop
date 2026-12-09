import { useCallback, useEffect, useMemo, useState } from "react";
import { Folder, FolderOpen, HardDrive, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { chooseWorkspaceDirectory, getLocalStorageInfo, listLocalWorkspaceFiles, setWorkspaceDirectory, type LocalStorageInfo, type WorkspaceEntry } from "@/core/storage/tauri-filesystem";
import { toast } from "sonner";

function formatBytes(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return value.toFixed(1) + " " + units[unit];
}

export default function LocalDataPage() {
  const [info, setInfo] = useState<LocalStorageInfo | null>(null);
  const [files, setFiles] = useState<WorkspaceEntry[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [changing, setChanging] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [storage, entries] = await Promise.all([getLocalStorageInfo(), listLocalWorkspaceFiles()]);
      setInfo(storage);
      setFiles(entries);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to load local data."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const totalBytes = useMemo(() => files.length ? files.filter(file => !file.is_directory).length : 0, [files]);
  const visibleFiles = useMemo(() => files.filter(file => file.path.toLowerCase().includes(filter.toLowerCase())).slice(0, 150), [files, filter]);

  const changePath = async () => {
    try {
      const destination = await chooseWorkspaceDirectory();
      if (!destination || destination === info?.workspace) return;
      setChanging(true);
      const updated = await setWorkspaceDirectory(destination);
      setInfo(updated);
      await refresh();
      toast.success("Workspace copied and switched successfully. The previous copy was retained.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to change workspace."); }
    finally { setChanging(false); }
  };

  if (loading && !info) return <main className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading local storage…</main>;

  return <main className="h-full min-h-0 overflow-y-auto">
    <div className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">Local data</h1><p className="mt-1 text-sm text-muted-foreground">Manage the local workspace, inspect files, and review application storage locations.</p></div>
        <Button variant="outline" onClick={() => void refresh()} disabled={loading}><RefreshCw className="mr-2 size-4"/>Refresh</Button>
      </header>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FolderOpen className="size-5"/> Workspace location</CardTitle><CardDescription>Knowledge, project resources, attachments, memory files and other user-managed content.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-muted/50 p-3 font-mono text-sm break-all">{info?.workspace ?? "Unavailable"}</div>
          <div className="flex flex-wrap items-center gap-2"><Button onClick={() => void changePath()} disabled={changing}><Folder className="mr-2 size-4"/>{changing ? "Copying workspace…" : "Change folder"}</Button><span className="text-xs text-muted-foreground">Existing files are copied and verified by successful completion; the old folder is not deleted.</span></div>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><HardDrive className="size-5"/> Application data</CardTitle><CardDescription>Internal application-managed data and configuration.</CardDescription></CardHeader><CardContent><p className="break-all rounded-lg bg-muted/50 p-3 font-mono text-sm">{info?.app_data ?? "Unavailable"}</p></CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-5"/> Database & credentials</CardTitle><CardDescription>Protected application-managed storage. These locations cannot be moved from this screen.</CardDescription></CardHeader><CardContent><p className="text-sm">{info?.database}</p><p className="mt-2 text-xs text-muted-foreground">API keys and tokens remain in operating-system secure storage.</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Workspace files</CardTitle><CardDescription>{files.length} entries · {totalBytes} files listed (folder sizes are not currently calculated)</CardDescription></div><div className="relative w-full sm:w-72"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" value={filter} onChange={event => setFilter(event.target.value)} placeholder="Filter by file or path"/></div></div></CardHeader>
        <CardContent><div className="divide-y rounded-lg border">{visibleFiles.map(file => <div key={file.path} className="flex min-w-0 items-center gap-3 px-3 py-2.5"><span className="text-muted-foreground">{file.is_directory ? <Folder className="size-4"/> : <HardDrive className="size-4"/>}</span><div className="min-w-0 flex-1"><p className="truncate text-sm">{file.name}</p><p className="truncate font-mono text-xs text-muted-foreground">{file.path}</p></div><span className="shrink-0 text-xs text-muted-foreground">{file.is_directory ? "Folder" : "File"}</span></div>)}{visibleFiles.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No matching files.</p>}</div>{files.length > 150 && <p className="mt-2 text-xs text-muted-foreground">Showing first 150 entries. Use the filter to narrow the list.</p>}</CardContent>
      </Card>
    </div>
  </main>;
}
