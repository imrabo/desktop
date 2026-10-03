import * as React from "react";
import { CommandIcon, PanelLeft, Search } from "lucide-react";
import { Outlet } from "react-router-dom";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command";

function SidebarSync({ desiredOpen, children }: { desiredOpen: boolean; children: React.ReactNode }) {
  const { open, toggleSidebar } = useSidebar();
  React.useEffect(() => {
    if (desiredOpen !== open) toggleSidebar();
  }, [desiredOpen, open, toggleSidebar]);
  return <>{children}</>;
}

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [commandOpen, setCommandOpen] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <SidebarProvider defaultOpen={sidebarOpen} className="h-svh min-h-0">
      <SidebarSync desiredOpen={sidebarOpen}>
        <AppSidebar />
      </SidebarSync>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-3">
          <Button variant="ghost" size="icon" onClick={() => setSidebarOpen((value) => !value)} aria-label="Toggle sidebar">
            <PanelLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            className="mx-auto h-9 w-full max-w-xl justify-between font-normal text-muted-foreground"
            onClick={() => setCommandOpen(true)}
          >
            <span className="flex items-center gap-2"><Search className="size-4" /> Search ImRabo</span>
            <span className="hidden items-center gap-1 sm:flex"><CommandIcon className="size-3" />K</span>
          </Button>
          <div className="w-9" />
        </header>
        <main className="min-h-0 flex-1 ">
          <Outlet />
        </main>
        {/* <footer className="flex h-7 shrink-0 items-center justify-between border-t px-3 text-[11px] text-muted-foreground">
          <span>ImRabo Desktop POC</span>
          <span>OpenAI-compatible API</span>
        </footer> */}
      </div>
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <Command>
          <CommandInput placeholder="Search or jump to..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Navigate">
              <CommandItem onSelect={() => { window.location.href = "/chat"; }}>Chat</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/agents"; }}>Agents</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/providers"; }}>Providers</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/memory"; }}>Memory</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/mcp"; }}>MCP / Tools</CommandItem>
              <CommandItem onSelect={() => { window.location.href = "/settings"; }}>Settings</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </SidebarProvider>
  );
}
