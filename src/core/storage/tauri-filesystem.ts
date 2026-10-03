import { invoke } from "@tauri-apps/api/core";

export interface FileEntry {
  path: string;
  name: string;
  isDirectory: boolean;
}

export interface WorkspaceInfo {
  root: string;
  memory: string;
}

export const tauriFilesystem = {
  initializeWorkspace(): Promise<WorkspaceInfo> {
    return invoke<WorkspaceInfo>("initialize_workspace");
  },

  readFile(path: string): Promise<string> {
    return invoke<string>("read_workspace_file", {
      relativePath: path,
    });
  },

  writeFile(
    path: string,
    content: string,
  ): Promise<void> {
    return invoke("write_workspace_file", {
      relativePath: path,
      content,
    });
  },

  deleteFile(path: string): Promise<void> {
    return invoke("delete_workspace_file", {
      relativePath: path,
    });
  },

  listDirectory(path = ""): Promise<FileEntry[]> {
    return invoke<FileEntry[]>(
      "list_workspace_directory",
      {
        relativePath: path,
      },
    );
  },
};