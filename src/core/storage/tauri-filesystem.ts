import { invoke, isTauri } from "@tauri-apps/api/core";
export interface WorkspaceInfo { root: string; memory: string }
export interface WorkspaceEntry { path: string; name: string; is_directory: boolean }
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


export interface LocalStorageInfo { workspace: string; app_data: string; database: string }
export async function getLocalStorageInfo(): Promise<LocalStorageInfo> {
  if (!isTauri()) throw new Error("Local storage management requires the desktop application.");
  return invoke<LocalStorageInfo>("get_local_storage_info");
}
export async function chooseWorkspaceDirectory(): Promise<string | null> {
  if (!isTauri()) throw new Error("Folder selection requires the desktop application.");
  return invoke<string | null>("choose_workspace_directory");
}
export async function setWorkspaceDirectory(destination: string): Promise<LocalStorageInfo> {
  if (!isTauri()) throw new Error("Workspace migration requires the desktop application.");
  return invoke<LocalStorageInfo>("set_workspace_directory", { destination });
}
export async function listLocalWorkspaceFiles(): Promise<WorkspaceEntry[]> {
  if (!isTauri()) throw new Error("Workspace listing requires the desktop application.");
  return invoke<WorkspaceEntry[]>("list_local_workspace_files");
}
