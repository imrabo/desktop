import { FolderKanban } from "lucide-react";

export default function ProjectsPage() {
  return (
    <main className="flex h-full min-h-0 items-center justify-center overflow-y-auto px-6 py-10">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <FolderKanban className="size-7" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Project workspaces are not available in this desktop build yet. Your projects area will appear here when project support is added.
        </p>
      </div>
    </main>
  );
}
