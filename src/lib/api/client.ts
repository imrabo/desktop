import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

export class ApiError extends Error {
  constructor(message: string, public readonly statusCode = 500, public readonly code = "API_ERROR", public readonly details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const configuredBaseUrl = import.meta.env.VITE_PUBLIC_API_URL?.trim();
const API_BASE_URL = configuredBaseUrl ? configuredBaseUrl.replace(/\/+$/, "") : undefined;
if (!API_BASE_URL) console.warn("VITE_PUBLIC_API_URL is not configured. Cloud account features will be unavailable.");

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setAccessToken = (token: string | null) => { accessToken = token; };
export const getAccessToken = () => accessToken;
export const clearAccessToken = () => { accessToken = null; };

type TokenPayload = { access_token?: unknown };
type ApiEnvelope = { success?: unknown; data?: unknown; message?: unknown };

function unwrapApiPayload(body: unknown): unknown {
  if (!body || typeof body !== "object" || !("success" in body)) return body;
  const envelope = body as ApiEnvelope;
  if (envelope.success === false) {
    throw new ApiError(typeof envelope.message === "string" ? envelope.message : "The API request failed.");
  }
  // Only unwrap a confirmed success envelope when it actually contains data.
  // Otherwise preserve the original object so direct token payloads are not lost.
  if (envelope.success === true && "data" in envelope && envelope.data !== undefined && envelope.data !== null) {
    return envelope.data;
  }
  return body;
}

export function readAccessToken(body: unknown): string | null {
  const payload = unwrapApiPayload(body);
  if (!payload || typeof payload !== "object") return null;
  const token = (payload as TokenPayload).access_token;
  return typeof token === "string" && token.trim().length > 0 ? token : null;
}

const axiosClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

axiosClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  if (!API_BASE_URL) return null;
  refreshPromise = (async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/v1/auth-user/refresh`, {}, { withCredentials: true, timeout: 30_000 });
      const token = readAccessToken(response.data);
      if (!token) return null;
      setAccessToken(token);
      return token;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

axiosClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retry &&
      !original.url?.includes("/auth-user/login") &&
      !original.url?.includes("/auth-user/refresh") &&
      !original.url?.includes("/auth-user/register")) {
      original._retry = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return axiosClient(original);
      }
      clearAccessToken();
    }
    const body = error.response?.data as Record<string, unknown> | undefined;
    const detail = body?.detail;
    const message = (typeof body?.message === "string" && body.message) ||
      (typeof detail === "string" && detail) || error.message || "The request could not be completed.";
    return Promise.reject(new ApiError(message, error.response?.status ?? 0, String(body?.code ?? "HTTP_ERROR"), detail ?? body?.errors));
  },
);

function unwrap<T>(body: unknown): T {
  return unwrapApiPayload(body) as T;
}

export class ApiClient {
  constructor(private readonly client: AxiosInstance = axiosClient) {}
  private ensureConfigured() {
    if (!API_BASE_URL) throw new ApiError("Cloud API is not configured. Set VITE_PUBLIC_API_URL in the build environment.", 0, "API_NOT_CONFIGURED");
  }
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured(); return unwrap<T>((await this.client.get(url, config)).data);
  }
  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured(); return unwrap<T>((await this.client.post(url, data, config)).data);
  }
  async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured(); return unwrap<T>((await this.client.patch(url, data, config)).data);
  }
  async delete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured(); return unwrap<T>((await this.client.delete(url, config)).data);
  }
}

export const apiClient = new ApiClient();
export { axiosClient };
