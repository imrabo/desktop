import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
type Density = "comfortable" | "compact";
type Radius = "default" | "large" | "full";
type Accent = "default" | "blue" | "violet" | "green" | "orange";
const KEY = "imrabo-appearance";
const defaults = { density: "comfortable" as Density, radius: "default" as Radius, accent: "default" as Accent, reducedMotion: false };
function loadAppearance() {
  try { const stored = localStorage.getItem(KEY); return stored ? { ...defaults, ...JSON.parse(stored) } : defaults; }
  catch { return defaults; }
}
export function AppearanceSettings() {
  const { theme } = useTheme();
  const [appearance, setAppearance] = useState(loadAppearance);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(appearance)); } catch { /* optional preference */ }
    const root = document.documentElement;
    root.dataset.density = appearance.density;
    root.dataset.radius = appearance.radius;
    root.dataset.accent = appearance.accent;
    root.dataset.reducedMotion = String(appearance.reducedMotion);
  }, [appearance]);
  const update = <K extends keyof typeof defaults>(key: K, value: (typeof defaults)[K]) => setAppearance((current) => ({ ...current, [key]: value }));
  return <section className="space-y-4"><Card><CardHeader><CardTitle>Appearance</CardTitle><CardDescription>Adjust the interface while keeping the existing Imrabo component styling.</CardDescription></CardHeader><CardContent className="space-y-6">
    <div className="space-y-2"><Label>Interface density</Label><ToggleGroup value={appearance.density} onValueChange={(value) => value && update("density", value as Density)} variant="outline"><ToggleGroupItem value="comfortable">Comfortable</ToggleGroupItem><ToggleGroupItem value="compact">Compact</ToggleGroupItem></ToggleGroup></div>
    <div className="space-y-2"><Label>Corner radius</Label><ToggleGroup value={appearance.radius} onValueChange={(value) => value && update("radius", value as Radius)} variant="outline"><ToggleGroupItem value="default">Default</ToggleGroupItem><ToggleGroupItem value="large">Large</ToggleGroupItem><ToggleGroupItem value="full">Pill</ToggleGroupItem></ToggleGroup></div>
    <div className="space-y-2"><Label>Accent preset</Label><ToggleGroup value={appearance.accent} onValueChange={(value) => value && update("accent", value as Accent)} variant="outline"><ToggleGroupItem value="default">Current</ToggleGroupItem><ToggleGroupItem value="blue">Blue</ToggleGroupItem><ToggleGroupItem value="violet">Violet</ToggleGroupItem><ToggleGroupItem value="green">Green</ToggleGroupItem><ToggleGroupItem value="orange">Orange</ToggleGroupItem></ToggleGroup></div>
    <div className="flex items-center justify-between gap-4"><div><Label>Reduce motion</Label><p className="text-sm text-muted-foreground">Reduce interface transitions and animations.</p></div><Switch checked={appearance.reducedMotion} onCheckedChange={(checked) => update("reducedMotion", checked)} /></div>
    <p className="text-xs text-muted-foreground">Current color mode: {theme}. Use General settings to switch light, dark, or system mode.</p>
  </CardContent></Card></section>;
}
