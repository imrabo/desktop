import * as React from "react";
import { CommandIcon, Moon, Search, Sun, UserRound } from "lucide-react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useTheme } from "@/components/theme-provider";

export default function AppLayout() {
  const [commandOpen, setCommandOpen] = React.useState(false);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const goTo = (path: string) => {
    navigate(path);
    setCommandOpen(false);
  };

  return (
    <SidebarProvider
      defaultOpen
      className="mx-2 my-2 h-[calc(100svh-1rem)] min-h-0 w-auto flex-1 overflow-hidden rounded-2xl border border-border bg-background shadow-xl md:mx-3 md:my-3 md:h-[calc(100svh-1.5rem)]"
    >
      <AppSidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-border/80 px-4 md:px-7">
          <div className="md:hidden">
            <SidebarTrigger className="size-9 rounded-xl" />
          </div>
          <Button
            variant="outline"
            className="mx-auto flex h-11 w-full max-w-[600px] items-center justify-between rounded-2xl border-border/80 bg-card/80 px-4 text-sm font-normal text-muted-foreground shadow-[0_8px_28px_rgba(34,91,180,0.08)] backdrop-blur-xl hover:border-primary/40 hover:bg-card"
            onClick={() => setCommandOpen(true)}
            aria-label="Open search"
          >
            <span className="flex items-center gap-3">
              <Search className="size-4" />
              <span>Search ImRabo...</span>
            </span>
            <span className="flex items-center gap-1 rounded-md border border-border/70 bg-muted/70 px-2 py-1 text-xs">
              <CommandIcon className="size-3" /> K
            </span>
          </Button>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="icon-lg"
              className="size-11 rounded-full border-border/80 bg-card/70"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button
              variant="outline"
              size="icon-lg"
              className="size-11 rounded-full border-border/80 bg-card/70"
              render={<Link to="/settings" />}
              aria-label="Account and settings"
              title="Account and settings"
            >
              <UserRound className="size-4" />
            </Button>
          </div>
        </header>

        <main className="relative min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>

      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <Command>
          <CommandInput placeholder="Search ImRabo or jump to a page..." />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup heading="Workspace">
              <CommandItem onSelect={() => goTo("/chat")}>Chat</CommandItem>
              <CommandItem onSelect={() => goTo("/connectors")}>Connectors</CommandItem>
              <CommandItem onSelect={() => goTo("/agents")}>Sub-agents</CommandItem>
              <CommandItem onSelect={() => goTo("/projects")}>Projects</CommandItem>
              <CommandItem onSelect={() => goTo("/settings")}>Settings</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </SidebarProvider>
  );
}
