import { tauriFilesystem } from "./tauri-filesystem";

export interface MarkdownDocument {
  path: string;
  name: string;
  title: string;
  content: string;
}

function titleFromPath(path: string): string {
  const name = path.split("/").pop() ?? path;

  return name
    .replace(/\.md$/i, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

export const markdownStore = {
  async list(directory: string): Promise<MarkdownDocument[]> {
    const entries =
      await tauriFilesystem.listDirectory(directory);

    const documents: MarkdownDocument[] = [];

    for (const entry of entries) {
      if (entry.isDirectory) {
        continue;
      }

      if (!entry.name.toLowerCase().endsWith(".md")) {
        continue;
      }

      const content =
        await tauriFilesystem.readFile(entry.path);

      documents.push({
        path: entry.path,
        name: entry.name,
        title: titleFromPath(entry.path),
        content,
      });
    }

    return documents;
  },

  async read(path: string): Promise<MarkdownDocument> {
    const content =
      await tauriFilesystem.readFile(path);

    return {
      path,
      name: path.split("/").pop() ?? path,
      title: titleFromPath(path),
      content,
    };
  },

  async write(
    path: string,
    content: string,
  ): Promise<MarkdownDocument> {
    await tauriFilesystem.writeFile(path, content);

    return {
      path,
      name: path.split("/").pop() ?? path,
      title: titleFromPath(path),
      content,
    };
  },

  async delete(path: string): Promise<void> {
    await tauriFilesystem.deleteFile(path);
  },
};
