import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
type Density = "comfortable" | "compact";
type Radius = "sharp" | "default" | "soft" | "round" | "pill";
type Accent = "default" | "blue" | "violet" | "green" | "orange";
type Appearance = { density: Density; radius: Radius; accent: Accent; reducedMotion: boolean };
const KEY = "imrabo-appearance";
const defaults: Appearance = { density: "comfortable", radius: "default", accent: "default", reducedMotion: false };
function loadAppearance(): Appearance {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!stored || typeof stored !== "object") return defaults;
    const value = stored as Partial<Appearance>;
    return { density: value.density === "compact" ? "compact" : "comfortable", radius: ["sharp", "soft", "round", "pill"].includes(value.radius ?? "") ? value.radius as Radius : "default", accent: ["blue", "violet", "green", "orange"].includes(value.accent ?? "") ? value.accent as Accent : "default", reducedMotion: value.reducedMotion === true };
  } catch { return defaults; }
}
export function AppearanceSettings() {
  const { theme } = useTheme();
  const [appearance, setAppearance] = useState<Appearance>(() => loadAppearance());
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(appearance)); } catch { /* optional preference */ }
    const root = document.documentElement;
    root.dataset.density = appearance.density;
    root.dataset.radius = appearance.radius;
    root.dataset.accent = appearance.accent;
    root.dataset.reducedMotion = String(appearance.reducedMotion);
  }, [appearance]);
  const update = <K extends keyof Appearance>(key: K, value: Appearance[K]) => setAppearance((current: Appearance) => ({ ...current, [key]: value }));
  return <section className="space-y-4"><Card><CardHeader><CardTitle>Appearance</CardTitle><CardDescription>Application-wide theme, density and corner styling. Defaults preserve the existing Imrabo appearance.</CardDescription></CardHeader><CardContent className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><Label>Interface density</Label><Select value={appearance.density} onValueChange={(value) => update("density", value as Density)}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="comfortable">Comfortable</SelectItem><SelectItem value="compact">Compact</SelectItem></SelectContent></Select></div>
    <div className="flex flex-wrap items-center justify-between gap-3"><Label>Application roundness</Label><Select value={appearance.radius} onValueChange={(value) => update("radius", value as Radius)}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="sharp">Sharp · 0px</SelectItem><SelectItem value="default">Default · 10px</SelectItem><SelectItem value="soft">Soft · 14px</SelectItem><SelectItem value="round">Rounded · 20px</SelectItem><SelectItem value="pill">Pill · 28px</SelectItem></SelectContent></Select></div>
    <div className="flex flex-wrap items-center justify-between gap-3"><Label>Accent preset</Label><Select value={appearance.accent} onValueChange={(value) => update("accent", value as Accent)}><SelectTrigger className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="default">Current</SelectItem><SelectItem value="blue">Blue</SelectItem><SelectItem value="violet">Violet</SelectItem><SelectItem value="green">Green</SelectItem><SelectItem value="orange">Orange</SelectItem></SelectContent></Select></div>
    <div className="flex items-center justify-between gap-4"><div><Label htmlFor="appearance-reduced-motion">Reduce motion</Label><p className="text-sm text-muted-foreground">Reduce interface transitions and animations.</p></div><Switch id="appearance-reduced-motion" checked={appearance.reducedMotion} onCheckedChange={(checked) => update("reducedMotion", checked)} /></div>
    <p className="text-xs text-muted-foreground">Current color mode: {theme}. Use General settings to switch light, dark, or system mode.</p>
  </CardContent></Card></section>;
}
