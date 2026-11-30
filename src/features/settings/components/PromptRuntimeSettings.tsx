import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import type { Settings } from "../types/settings.types";

export function PromptRuntimeSettings({
  settings,
  onSave,
  saving = false,
}: {
  settings: Settings;
  onSave: (patch: Partial<Settings>) => Promise<unknown>;
  saving?: boolean;
}) {
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [promptEnabled, setPromptEnabled] = useState(settings.systemPromptEnabled);
  const [toolsEnabled, setToolsEnabled] = useState(settings.toolCallingEnabled);
  const [maxRounds, setMaxRounds] = useState(settings.toolCallingMaxRounds);
  const [maxCalls, setMaxCalls] = useState(settings.toolCallingMaxCalls);
  const [status, setStatus] = useState("");

  useEffect(() => {
    setSystemPrompt(settings.systemPrompt);
    setPromptEnabled(settings.systemPromptEnabled);
    setToolsEnabled(settings.toolCallingEnabled);
    setMaxRounds(settings.toolCallingMaxRounds);
    setMaxCalls(settings.toolCallingMaxCalls);
  }, [settings]);

  async function save() {
    setStatus("");
    try {
      await onSave({
        systemPrompt,
        systemPromptEnabled: promptEnabled,
        toolCallingEnabled: toolsEnabled,
        toolCallingMaxRounds: Math.min(8, Math.max(1, maxRounds)),
        toolCallingMaxCalls: Math.min(16, Math.max(1, maxCalls)),
      });
      setStatus("Runtime settings saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save runtime settings.");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Global system prompt</CardTitle>
          <CardDescription>
            This prompt is prepended to normal chat requests. Agent instructions and model-specific prompt overrides are appended after it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Apply global system prompt</p>
              <p className="text-xs text-muted-foreground">Turn this off to send no global prompt.</p>
            </div>
            <Switch checked={promptEnabled} onCheckedChange={setPromptEnabled} aria-label="Enable global system prompt" />
          </div>
          <Textarea
            value={systemPrompt}
            onChange={(event) => setSystemPrompt(event.target.value)}
            placeholder="Define ImRabo's default role, response style, policies, and operating rules..."
            className="min-h-56 font-mono text-sm"
            maxLength={30_000}
          />
          <p className="text-xs text-muted-foreground">{systemPrompt.length.toLocaleString()} / 30,000 characters</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tool execution</CardTitle>
          <CardDescription>
            Configure the global execution budget. Individual agents can use lower limits; the runtime enforces the lower effective limit.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">Enable AI tool calling</p>
              <p className="text-xs text-muted-foreground">When disabled, no tool definitions are sent to the model.</p>
            </div>
            <Switch checked={toolsEnabled} onCheckedChange={setToolsEnabled} aria-label="Enable AI tool calling" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="tool-round-limit" className="text-sm font-medium">Maximum tool-calling rounds</label>
              <Input id="tool-round-limit" type="number" min={1} max={8} value={maxRounds} onChange={(event) => setMaxRounds(Number(event.target.value))} disabled={!toolsEnabled} />
              <p className="text-xs text-muted-foreground">1–8 rounds. After the final round, ImRabo asks the model for a final answer without more tool calls.</p>
            </div>
            <div className="space-y-2">
              <label htmlFor="tool-call-limit" className="text-sm font-medium">Maximum tool executions per response</label>
              <Input id="tool-call-limit" type="number" min={1} max={16} value={maxCalls} onChange={(event) => setMaxCalls(Number(event.target.value))} disabled={!toolsEnabled} />
              <p className="text-xs text-muted-foreground">1–16 individual tool executions across all rounds.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      <div className="flex justify-end">
        <Button onClick={() => void save()} disabled={saving}> {saving ? "Saving..." : "Save prompt and runtime settings"} </Button>
      </div>
    </div>
  );
}
