import type { Settings } from "../types/settings.types";\nimport { useTheme } from "@/components/theme-provider";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface GeneralSettingsProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}

export function GeneralSettings({
  settings,
  onChange,
}: GeneralSettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>General</CardTitle>
        <CardDescription>
          Configure the basic behavior of your ImRabo application.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex items-center justify-between gap-6">
          <div className="space-y-1">
            <label
              htmlFor="theme"
              className="text-sm font-medium"
            >
              Theme
            </label>

            <p className="text-sm text-muted-foreground">
              Choose how ImRabo should appear.
            </p>
          </div>

          <Select
            value={settings.theme}
            onValueChange={(value) =>
              onChange({
                theme: value as Settings["theme"],
              })
            }
          >
            <SelectTrigger
              id="theme"
              className="w-[160px]"
            >
              <SelectValue placeholder="Select theme" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="system">
                System
              </SelectItem>

              <SelectItem value="light">
                Light
              </SelectItem>

              <SelectItem value="dark">
                Dark
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}