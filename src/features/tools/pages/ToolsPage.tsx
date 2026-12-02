import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Folder, FileText, Save, RefreshCw, ShieldCheck, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isTauri } from "@tauri-apps/api/core";
import { authorizeWorkspaceRoot, listAuthorizedWorkspaceRoots, revokeWorkspaceRoot, listWorkspaceDirectory, readWorkspaceFile, writeWorkspaceFile, type WorkspaceEntry } from "@/core/storage/tauri-filesystem";
import { useTools } from "../hooks/useTools";
import { ToolCard } from "../components/ToolCard";

export default function ToolsPage() {
  const navigate = useNavigate();
  const native = isTauri();
  const { data: tools = [], isLoading, error } = useTools();
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState<WorkspaceEntry[]>([]);
  const [directory, setDirectory] = useState("");
  const [path, setPath] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [folderPath, setFolderPath] = useState("");
  const [authorizedRoots, setAuthorizedRoots] = useState<string[]>([]);
  const filtered = useMemo(() => tools.filter((tool) => [tool.name, tool.description, tool.category, tool.id].some((value) => value.toLowerCase().includes(search.toLowerCase()))), [tools, search]);
  const availableCount = tools.filter((tool) => tool.available).length;
  const unavailableCount = tools.length - availableCount;
  const enabledCount = tools.filter((tool) => tool.enabled).length;

  useEffect(() => {
    if (native) void listAuthorizedWorkspaceRoots().then(setAuthorizedRoots).catch(() => undefined);
  }, [native]);

  async function authorizeFolder() {
    if (!folderPath.trim()) return;
    setBusy(true);
    try {
      const roots = await authorizeWorkspaceRoot(folderPath.trim());
      setAuthorizedRoots(roots);
      setDirectory(folderPath.trim());
      setFolderPath("");
      await refresh(folderPath.trim());
      setStatus("Project folder authorized. File tools can now access files inside this folder.");
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "Unable to authorize folder."); }
    finally { setBusy(false); }
  }

  async function revokeFolder(root: string) {
    setBusy(true);
    try {
      const roots = await revokeWorkspaceRoot(root);
      setAuthorizedRoots(roots);
      if (directory === root || directory.startsWith(root + "/") || directory.startsWith(root + "\\")) {
        setDirectory("");
        setEntries([]);
        setPath("");
        setContent("");
      }
      setStatus("Project folder access revoked.");
    } catch (cause) { setStatus(cause instanceof Error ? cause.message : "Unable to revoke folder access."); }
    finally { setBusy(false); }
  }

  async function refresh(target = directory) {
    if (!native) { setStatus("Workspace file tools are available in the installed ImRabo desktop application."); return; }
    setBusy(true);
    try { setEntries(await listWorkspaceDirectory(target)); setDirectory(target); setStatus(""); }
    catch (cause) { setStatus(cause instanceof Error ? cause.message : "Unable to list workspace."); }
    finally { setBusy(false); }
  }
  async function openFile(file: WorkspaceEntry) {
    if (file.is_directory) return refresh(file.path);
    setBusy(true);
    try { setPath(file.path); setContent(await readWorkspaceFile(file.path)); setStatus(""); }
    catch (cause) { setStatus(cause instanceof Error ? cause.message : "Unable to read file."); }
    finally { setBusy(false); }
  }
  async function saveFile() {
    if (!path.trim()) return;
    setBusy(true);
    try { await writeWorkspaceFile(path, content); setStatus("File saved successfully."); await refresh(directory); }
    catch (cause) { setStatus(cause instanceof Error ? cause.message : "Unable to save file."); }
    finally { setBusy(false); }
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Tools</h1>
          <p className="mt-1 text-sm text-muted-foreground">Browse the unified tool connector catalog. Open a tool to inspect its schema, permissions, and availability.</p>
        </header>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tools..." className="pl-9" /></div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-md border px-2.5 py-1">{enabledCount} enabled</span>
            <span className="rounded-md border px-2.5 py-1">{availableCount} available</span>
            {unavailableCount > 0 && <span className="rounded-md border px-2.5 py-1">{unavailableCount} unavailable</span>}
          </div>
        </div>
        {error instanceof Error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        {isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading tools...</p> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tool) => <ToolCard key={tool.id} tool={tool} onSelect={() => navigate(`/tools/${encodeURIComponent(tool.id)}`)} />)}
          </div>
        )}
        {!isLoading && filtered.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No matching tools found.</p>}

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Folder className="size-4" />Workspace file explorer</CardTitle><CardDescription>Browse the managed workspace or explicitly authorize an existing project folder on your computer.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 rounded-lg border p-3">
              <div><p className="text-sm font-medium">Authorized project folders</p><p className="mt-1 text-xs text-muted-foreground">Add a folder such as P:\project\ImRabo\desktop. ImRabo will only access folders you explicitly authorize.</p></div>
              <div className="flex flex-col gap-2 sm:flex-row"><Input value={folderPath} onChange={(event) => setFolderPath(event.target.value)} placeholder="P:\project\ImRabo\desktop" aria-label="Project folder path" /><Button onClick={() => void authorizeFolder()} disabled={!native || busy || !folderPath.trim()}>Authorize folder</Button></div>
              {authorizedRoots.map((root) => <div key={root} className="flex min-w-0 items-center gap-2 text-xs"><Folder className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 break-all">{root}</span><Button size="sm" variant="ghost" onClick={() => void revokeFolder(root)} disabled={busy}>Revoke</Button></div>)}
              {!authorizedRoots.length && <p className="text-xs text-muted-foreground">No external folders authorized.</p>}
            </div>
            <div className="grid gap-4 md:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2"><Input value={directory} onChange={(event) => setDirectory(event.target.value)} placeholder="Workspace directory" /><Button size="icon" variant="outline" onClick={() => void refresh()} disabled={!native || busy} aria-label="Refresh directory"><RefreshCw className="size-4" /></Button></div>
              <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border p-2">
                {entries.map((entry) => <button key={entry.path} type="button" onClick={() => void openFile(entry)} className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-muted">{entry.is_directory ? <Folder className="size-4 text-muted-foreground" /> : <FileText className="size-4 text-muted-foreground" />}<span className="truncate">{entry.name}</span></button>)}
                {entries.length === 0 && <p className="p-3 text-xs text-muted-foreground">{native ? "No files in this directory." : "Open this page in the desktop app to access workspace files."}</p>}
              </div>
              <Button variant="outline" size="sm" onClick={() => void refresh(directory.replace(/\\/g, "/").split("/").slice(0, -1).join("/"))} disabled={!native || !directory}>Up one level</Button>
            </div>
            <div className="space-y-3"><Input value={path} onChange={(event) => setPath(event.target.value)} placeholder="relative/path/to/file.txt" aria-label="Workspace file path" /><Textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Select a file or enter new file content..." className="min-h-64 font-mono text-xs" /><Button onClick={() => void saveFile()} disabled={!native || busy || !path.trim()}><Save className="mr-2 size-4" />Save file</Button></div>
            </div>
          </CardContent>
        </Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" />Execution permissions</CardTitle></CardHeader><CardContent className="space-y-2 text-sm text-muted-foreground"><p>Tool enablement is changed on each tool's detail page. Disabled tools are excluded from AI function definitions and cannot be dispatched.</p><p>Shell execution remains unavailable until a permission-controlled local execution bridge is implemented. Network tools only accept public HTTPS targets and reject redirects.</p><p>{availableCount} tools are executable in this runtime; unavailable entries remain visible with their reason and are never advertised to models.</p>{status && <p role="status" className="text-foreground">{status}</p>}</CardContent></Card>
      </div>
    </main>
  );
}
