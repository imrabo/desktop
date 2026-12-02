import { invoke, isTauri } from "@tauri-apps/api/core";
export interface WorkspaceInfo { root: string; memory: string }
export interface WorkspaceEntry { path: string; name: string; is_directory: boolean }
export async function authorizeWorkspaceRoot(path: string): Promise<string[]> { if (!isTauri()) throw new Error("Folder authorization is available in the desktop application."); return invoke<string[]>("authorize_workspace_root", { path }); }
export async function listAuthorizedWorkspaceRoots(): Promise<string[]> { if (!isTauri()) return []; return invoke<string[]>("list_authorized_workspace_roots"); }
export async function revokeWorkspaceRoot(path: string): Promise<string[]> { if (!isTauri()) throw new Error("Folder authorization is available in the desktop application."); return invoke<string[]>("revoke_workspace_root", { path }); }
export async function initializeWorkspace(): Promise<WorkspaceInfo | null> { if (!isTauri()) return null; return invoke<WorkspaceInfo>("initialize_workspace"); }
export async function readWorkspaceFile(relativePath: string): Promise<string> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<string>("read_workspace_file", { relativePath }); }
export async function writeWorkspaceFile(relativePath: string, content: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("write_workspace_file", { relativePath, content }); }
export async function deleteWorkspaceFile(relativePath: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("delete_workspace_file", { relativePath }); }
export async function createWorkspaceDirectory(relativePath: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("create_workspace_directory", { relativePath }); }
export async function deleteWorkspaceDirectory(relativePath: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("delete_workspace_directory", { relativePath }); }
export async function copyWorkspaceFile(sourcePath: string, destinationPath: string): Promise<number> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<number>("copy_workspace_file", { sourcePath, destinationPath }); }
export async function moveWorkspaceFile(sourcePath: string, destinationPath: string): Promise<void> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke("move_workspace_file", { sourcePath, destinationPath }); }
export interface WorkspaceFileMetadata { path: string; is_file: boolean; is_directory: boolean; size_bytes: number; modified_unix_seconds: number | null }
export async function getWorkspaceFileMetadata(relativePath: string): Promise<WorkspaceFileMetadata> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<WorkspaceFileMetadata>("get_workspace_file_metadata", { relativePath }); }
export async function listWorkspaceDirectory(relativePath = ""): Promise<WorkspaceEntry[]> { if (!isTauri()) throw new Error("Native workspace storage is available in the desktop application."); return invoke<WorkspaceEntry[]>("list_workspace_directory", { relativePath }); }
export const tauriFilesystem = {
  listDirectory: async (path: string) => (await listWorkspaceDirectory(path)).map((entry) => ({ ...entry, isDirectory: entry.is_directory })),
  readFile: readWorkspaceFile,
  writeFile: writeWorkspaceFile,
  deleteFile: deleteWorkspaceFile,
};
