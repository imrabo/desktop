import { useEffect, useState } from "react"
import {
  Folder,
  FileText,
  Save,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Globe,
  Wrench,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  listWorkspaceDirectory,
  readWorkspaceFile,
  writeWorkspaceFile,
  type WorkspaceEntry,
} from "@/core/storage/tauri-filesystem"
import { isTauri } from "@tauri-apps/api/core"

const builtinTools = [
  {
    name: "read_file",
    description: "Read a UTF-8 file inside the ImRabo workspace.",
    permission: "Workspace read",
    available: true,
  },
  {
    name: "write_file",
    description: "Create or update a UTF-8 file inside the ImRabo workspace.",
    permission: "Workspace write",
    available: true,
  },
  {
    name: "list_directory",
    description: "List files and folders in the ImRabo workspace.",
    permission: "Workspace read",
    available: true,
  },
  {
    name: "http_get",
    description: "HTTP GET requests through the local-agent allowlist.",
    permission: "Network access",
    available: false,
  },
  {
    name: "run_command",
    description:
      "Execute a local process. Disabled by default in the local-agent runtime.",
    permission: "Shell execution",
    available: false,
  },
]
export default function ToolsPage() {
  const [entries, setEntries] = useState<WorkspaceEntry[]>([])
  const [directory, setDirectory] = useState("")
  const [path, setPath] = useState("")
  const [content, setContent] = useState("")
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  const native = isTauri()
  async function refresh(target = directory) {
    if (!native) {
      setStatus(
        "Workspace file tools are available in the installed ImRabo desktop application."
      )
      return
    }
    setBusy(true)
    try {
      setEntries(await listWorkspaceDirectory(target))
      setDirectory(target)
      setStatus("")
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Unable to list workspace."
      )
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void refresh("")
  }, [])
  async function openFile(file: WorkspaceEntry) {
    if (file.is_directory) {
      await refresh(file.path)
      return
    }
    setBusy(true)
    try {
      setPath(file.path)
      setContent(await readWorkspaceFile(file.path))
      setStatus("")
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to read file.")
    } finally {
      setBusy(false)
    }
  }
  async function saveFile() {
    if (!path.trim()) return
    setBusy(true)
    try {
      await writeWorkspaceFile(path, content)
      setStatus("File saved to the ImRabo workspace.")
      await refresh(directory)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to save file.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">
            Built-in & local tools
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tools shipped with ImRabo and the local-agent runtime. Local file
            operations are sandboxed to the app workspace.
          </p>
        </header>
        <div className="grid gap-3 md:grid-cols-2">
          {builtinTools.map((tool) => (
            <Card key={tool.name}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="size-4" />
                  {tool.name}
                </CardTitle>
                <CardDescription>{tool.permission}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
                <p className="text-xs">
                  {tool.available ? (
                    <span className="text-emerald-600">
                      Available in desktop
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Requires local-agent runtime integration
                    </span>
                  )}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Folder className="size-4" />
              Workspace file explorer
            </CardTitle>
            <CardDescription>
              Read and write files only inside the application-managed workspace
              directory.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Input
                  value={directory}
                  onChange={(event) => setDirectory(event.target.value)}
                  placeholder="Workspace directory"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => void refresh()}
                  disabled={!native || busy}
                  aria-label="Refresh directory"
                >
                  <RefreshCw className="size-4" />
                </Button>
              </div>
              <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border p-2">
                {entries.map((entry) => (
                  <button
                    key={entry.path}
                    onClick={() => void openFile(entry)}
                    className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm hover:bg-muted"
                  >
                    <span className="text-muted-foreground">
                      {entry.is_directory ? (
                        <Folder className="size-4" />
                      ) : (
                        <FileText className="size-4" />
                      )}
                    </span>
                    <span className="truncate">{entry.name}</span>
                  </button>
                ))}
                {entries.length === 0 && (
                  <p className="p-3 text-xs text-muted-foreground">
                    {native
                      ? "No files in this directory."
                      : "Open this page in the desktop app to access workspace files."}
                  </p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  void refresh(directory.split("/").slice(0, -1).join("/"))
                }
                disabled={!native || !directory}
              >
                Up one level
              </Button>
            </div>
            <div className="space-y-3">
              <Input
                value={path}
                onChange={(event) => setPath(event.target.value)}
                placeholder="relative/path/to/file.txt"
                aria-label="Workspace file path"
              />
              <Textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="Select a file or enter new file content…"
                className="min-h-64 font-mono text-xs"
              />
              <Button
                onClick={() => void saveFile()}
                disabled={!native || busy || !path.trim()}
              >
                <Save className="mr-2 size-4" />
                Save file
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4" />
              Execution boundaries
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              <Terminal className="mr-2 inline size-4" />
              Shell execution remains disabled by default in the local-agent
              repository and must not be enabled implicitly by the desktop UI.
            </p>
            <p>
              <Globe className="mr-2 inline size-4" />
              HTTP tools are constrained by the local-agent host allowlist. The
              desktop app currently has no dedicated local-agent tool invocation
              endpoint, so these tools are shown as requiring runtime
              integration rather than simulated as working.
            </p>
            {status && (
              <p role="status" className="text-foreground">
                {status}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
