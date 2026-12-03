import { apiClient } from "@/lib/api/client";

export interface Device {
  device_id: string;
  name: string;
  platform: string;
  app_version?: string | null;
  push_token?: string | null;
  metadata?: Record<string, unknown>;
}

export const deviceApi = {
  list: () => apiClient.get<Device[]>("/devices"),
  get: (id: string) => apiClient.get<Device>(`/devices/${encodeURIComponent(id)}`),
  register: (device: Device) => apiClient.post<Device>("/devices", device),
  update: (id: string, patch: Partial<Pick<Device, "name" | "app_version" | "push_token" | "metadata">>) =>
    apiClient.patch<Device>(`/devices/${encodeURIComponent(id)}`, patch),
  revoke: (id: string) => apiClient.delete<void>(`/devices/${encodeURIComponent(id)}`),
};
