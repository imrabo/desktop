import { invoke, isTauri } from "@tauri-apps/api/core";
export interface WorkspaceInfo { root: string; memory: string }
export interface WorkspaceEntry { path: string; name: string; is_directory: boolean }
export async function initializeWorkspace(): Promise<WorkspaceInfo | null> { if (!isTauri()) return null; return invoke<WorkspaceInfo>("initialize_workspace"); }
export async function readWorkspaceFile(relativePath: string): Promise<string> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<string>("read_workspace_file", { relativePath }); }
export async function writeWorkspaceFile(relativePath: string, content: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("write_workspace_file", { relativePath, content }); }
export async function deleteWorkspaceFile(relativePath: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("delete_workspace_file", { relativePath }); }
export async function listWorkspaceDirectory(relativePath = ""): Promise<WorkspaceEntry[]> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<WorkspaceEntry[]>("list_workspace_directory", { relativePath }); }
export const tauriFilesystem = {
  listDirectory: async (path: string) => (await listWorkspaceDirectory(path)).map((entry) => ({ ...entry, isDirectory: entry.is_directory })),
  readFile: readWorkspaceFile,
  writeFile: writeWorkspaceFile,
  deleteFile: deleteWorkspaceFile,
};
