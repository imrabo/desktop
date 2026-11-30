import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Density = "comfortable" | "compact";
type Radius = "default" | "large" | "full";
type Accent = "default" | "blue" | "violet" | "green" | "orange";
type Appearance = { density: Density; radius: Radius; accent: Accent; reducedMotion: boolean };
const KEY = "imrabo-appearance";
const defaults: Appearance = { density: "comfortable", radius: "default", accent: "default", reducedMotion: false };

function loadAppearance(): Appearance {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!stored || typeof stored !== "object") return defaults;
    const value = stored as Partial<Appearance>;
    return {
      density: value.density === "compact" ? "compact" : "comfortable",
      radius: value.radius === "large" || value.radius === "full" ? value.radius : "default",
      accent: ["blue", "violet", "green", "orange"].includes(value.accent ?? "") ? value.accent as Accent : "default",
      reducedMotion: value.reducedMotion === true,
    };
  } catch {
    return defaults;
  }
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

  const update = <K extends keyof Appearance>(key: K, value: Appearance[K]) => {
    setAppearance((current: Appearance) => ({ ...current, [key]: value }));
  };

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Adjust the interface while keeping the existing Imrabo component styling.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="appearance-density">Interface density</Label>
            <Select value={appearance.density} onValueChange={(value) => update("density", value as Density)}>
              <SelectTrigger id="appearance-density" className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="comfortable">Comfortable</SelectItem>
                <SelectItem value="compact">Compact</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="appearance-radius">Corner radius</Label>
            <Select value={appearance.radius} onValueChange={(value) => update("radius", value as Radius)}>
              <SelectTrigger id="appearance-radius" className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Default</SelectItem>
                <SelectItem value="large">Large</SelectItem>
                <SelectItem value="full">Pill</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Label htmlFor="appearance-accent">Accent preset</Label>
            <Select value={appearance.accent} onValueChange={(value) => update("accent", value as Accent)}>
              <SelectTrigger id="appearance-accent" className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="default">Current</SelectItem>
                <SelectItem value="blue">Blue</SelectItem>
                <SelectItem value="violet">Violet</SelectItem>
                <SelectItem value="green">Green</SelectItem>
                <SelectItem value="orange">Orange</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor="appearance-reduced-motion">Reduce motion</Label>
              <p className="text-sm text-muted-foreground">Reduce interface transitions and animations.</p>
            </div>
            <Switch id="appearance-reduced-motion" checked={appearance.reducedMotion} onCheckedChange={(checked) => update("reducedMotion", checked)} />
          </div>
          <p className="text-xs text-muted-foreground">Current color mode: {theme}. Use General settings to switch light, dark, or system mode.</p>
        </CardContent>
      </Card>
    </section>
  );
}
