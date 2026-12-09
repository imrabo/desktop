import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";

/**
 * All renderer HTTP traffic goes through this Axios transport.
 * Use stream mode for SSE/streaming protocols; never call browser fetch().
 */
export const httpClient = axios.create({
  timeout: 30_000,
  headers: { Accept: "application/json" },
  maxRedirects: 0,
});

export async function httpGet<T>(url: string, config: AxiosRequestConfig = {}): Promise<T> {
  const response = await httpClient.get<T>(url, config);
  return response.data;
}

export async function httpPost<T>(url: string, data?: unknown, config: AxiosRequestConfig = {}): Promise<T> {
  const response = await httpClient.post<T>(url, data, config);
  return response.data;
}

export async function httpRequest<T>(config: AxiosRequestConfig): Promise<AxiosResponse<T>> {
  return httpClient.request<T>(config);
}

export function axiosErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { detail?: unknown; message?: unknown } | undefined;
    if (typeof body?.detail === "string") return body.detail;
    if (typeof body?.message === "string") return body.message;
    return error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
