import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Folder, FileText, Save, RefreshCw, ShieldCheck, Wrench, Search, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { listWorkspaceDirectory, readWorkspaceFile, writeWorkspaceFile, type WorkspaceEntry } from "@/core/storage/tauri-filesystem";
import { isTauri } from "@tauri-apps/api/core";
import { useBuiltinTools, useSetBuiltinToolEnabled } from "../hooks/useBuiltinTools";
import type { BuiltinToolDefinition } from "../types/tool.types";

export default function ToolsPage() {
  const native = isTauri();
  const queryClient = useQueryClient();
  const { data: tools = [], isLoading: toolsLoading, error: toolsError } = useBuiltinTools();
  const setEnabled = useSetBuiltinToolEnabled();
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState<WorkspaceEntry[]>([]);
  const [directory, setDirectory] = useState("");
  const [path, setPath] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => tools.filter((tool) =>
    [tool.name, tool.description, tool.category].some((value) => value.toLowerCase().includes(search.toLowerCase()))
  ), [tools, search]);

  async function refresh(target = directory) {
    if (!native) {
      setStatus("Workspace file tools are available in the installed ImRabo desktop application.");
      return;
    }
    setBusy(true);
    try {
      setEntries(await listWorkspaceDirectory(target));
      setDirectory(target);
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to list workspace.");
    } finally {
      setBusy(false);
    }
  }

  async function openFile(file: WorkspaceEntry) {
    if (file.is_directory) return refresh(file.path);
    setBusy(true);
    try {
      setPath(file.path);
      setContent(await readWorkspaceFile(file.path));
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to read file.");
    } finally {
      setBusy(false);
    }
  }

  async function saveFile() {
    if (!path.trim()) return;
    setBusy(true);
    try {
      await writeWorkspaceFile(path, content);
      setStatus("File saved to the ImRabo workspace.");
      await refresh(directory);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to save file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Tools</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage built-in tools available to ImRabo and its agents.
          </p>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tools..." className="pl-9" />
          </div>
          <p className="text-sm text-muted-foreground">
            {tools.filter((tool) => tool.enabled).length} of {tools.length} enabled
          </p>
        </div>

        {toolsError && <p role="alert" className="text-sm text-destructive">{toolsError instanceof Error ? toolsError.message : "Unable to load tools."}</p>}

        {toolsLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading tools...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tool) => (
              <Card key={tool.id} className="flex min-w-0 flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Wrench className="size-4 shrink-0" />
                        <span className="truncate">{tool.name}</span>
                      </CardTitle>
                      <CardDescription>{tool.category} · {tool.permission}</CardDescription>
                    </div>
                    <Switch
                      checked={tool.enabled}
                      disabled={setEnabled.isPending || !tool.available}
                      onCheckedChange={(enabled) => setEnabled.mutate({ id: tool.id, enabled })}
                      aria-label={`Enable ${tool.name}`}
                    />
                  </div>
                </CardHeader>
                <CardContent className="mt-auto space-y-2">
                  <p className="text-sm text-muted-foreground">{tool.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {tool.available ? (tool.enabled ? "Enabled for AI tool selection" : "Disabled") : tool.availabilityReason}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Folder className="size-4" />Workspace file explorer</CardTitle>
            <CardDescription>Read and write files only inside the application-managed workspace directory.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Input value={directory} onChange={(event) => setDirectory(event.target.value)} placeholder="Workspace directory" />
                <Button size="icon" variant="outline" onClick={() => void refresh()} disabled={!native || busy} aria-label="Refresh directory"><RefreshCw className="size-4" /></Button>
              </div>
              <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border p-2">
                {entries.map((entry) => (
                  <button key={entry.path} type="button" onClick={() => void openFile(entry)} className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-muted">
                    {entry.is_directory ? <Folder className="size-4 text-muted-foreground" /> : <FileText className="size-4 text-muted-foreground" />}
                    <span className="truncate">{entry.name}</span>
                  </button>
                ))}
                {entries.length === 0 && <p className="p-3 text-xs text-muted-foreground">{native ? "No files in this directory." : "Open this page in the desktop app to access workspace files."}</p>}
              </div>
              <Button variant="outline" size="sm" onClick={() => void refresh(directory.split("/").slice(0, -1).join("/"))} disabled={!native || !directory}>Up one level</Button>
            </div>
            <div className="space-y-3">
              <Input value={path} onChange={(event) => setPath(event.target.value)} placeholder="relative/path/to/file.txt" aria-label="Workspace file path" />
              <Textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Select a file or enter new file content..." className="min-h-64 font-mono text-xs" />
              <Button onClick={() => void saveFile()} disabled={!native || busy || !path.trim()}><Save className="mr-2 size-4" />Save file</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" />Execution permissions</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p><Power className="mr-2 inline size-4" />Disabled tools are excluded from AI function definitions and cannot be dispatched by the desktop runtime.</p>
            <p>Shell execution and unrestricted network access remain unavailable until a separate permission-controlled runtime bridge is implemented. UI enablement cannot override runtime security checks.</p>
            {status && <p role="status" className="text-foreground">{status}</p>}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
