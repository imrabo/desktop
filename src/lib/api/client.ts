import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 500,
    public readonly code = "API_ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const API_PREFIX = "/api/v1";
const configuredBaseUrl = import.meta.env.VITE_PUBLIC_API_URL?.trim();
const API_BASE_URL = configuredBaseUrl
  ? configuredBaseUrl.replace(/\/+$/, "")
  : undefined;

if (!API_BASE_URL) {
  console.warn("VITE_PUBLIC_API_URL is not configured. Cloud account features will be unavailable.");
}

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

export const clearAccessToken = () => {
  accessToken = null;
};

type ApiEnvelope = {
  success?: unknown;
  data?: unknown;
  message?: unknown;
};

type TokenPayload = {
  access_token?: unknown;
  token_type?: unknown;
};

function unwrapApiPayload(body: unknown): unknown {
  if (!body || typeof body !== "object" || !("success" in body)) {
    return body;
  }

  const envelope = body as ApiEnvelope;

  if (envelope.success === false) {
    throw new ApiError(
      typeof envelope.message === "string"
        ? envelope.message
        : "The API request failed.",
    );
  }

  if (
    envelope.success === true &&
    "data" in envelope &&
    envelope.data !== undefined &&
    envelope.data !== null
  ) {
    return envelope.data;
  }

  return body;
}

export function readTokenResponse(body: unknown): { access_token: string; token_type?: string } {
  const payload = unwrapApiPayload(body);

  if (!payload || typeof payload !== "object") {
    throw new ApiError("The authentication service did not return an access token.", 502, "AUTH_TOKEN_MISSING");
  }

  const tokenPayload = payload as TokenPayload;
  const accessTokenValue = tokenPayload.access_token;

  if (typeof accessTokenValue !== "string" || accessTokenValue.trim().length === 0) {
    throw new ApiError("The authentication service did not return an access token.", 502, "AUTH_TOKEN_MISSING");
  }

  if (tokenPayload.token_type !== undefined && typeof tokenPayload.token_type !== "string") {
    throw new ApiError("The authentication service returned an invalid token type.", 502, "AUTH_TOKEN_INVALID");
  }

  return {
    access_token: accessTokenValue,
    ...(typeof tokenPayload.token_type === "string" ? { token_type: tokenPayload.token_type } : {}),
  };
}

function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (normalizedPath === API_PREFIX || normalizedPath.startsWith(`${API_PREFIX}/`)) {
    return normalizedPath;
  }
  return `${API_PREFIX}${normalizedPath}`;
}

const axiosClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL ? `${API_BASE_URL}${API_PREFIX}` : undefined,
  timeout: 30_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

axiosClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  if (!API_BASE_URL) return null;

  refreshPromise = (async () => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}${API_PREFIX}/auth-user/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 30_000,
          headers: { Accept: "application/json", "Content-Type": "application/json" },
        },
      );
      const token = readTokenResponse(response.data);
      setAccessToken(token.access_token);
      return token.access_token;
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
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    const requestUrl = original?.url ?? "";

    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !requestUrl.includes("/auth-user/login") &&
      !requestUrl.includes("/auth-user/refresh") &&
      !requestUrl.includes("/auth-user/register")
    ) {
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
    const detailMessage =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail.map((item) => {
              if (item && typeof item === "object" && "msg" in item) {
                return String((item as { msg: unknown }).msg);
              }
              return String(item);
            }).join("; ")
          : undefined;
    const message =
      (typeof body?.message === "string" && body.message) ||
      detailMessage ||
      error.message ||
      "The request could not be completed.";

    return Promise.reject(
      new ApiError(
        message,
        error.response?.status ?? 0,
        String(body?.code ?? "HTTP_ERROR"),
        detail ?? body?.errors,
      ),
    );
  },
);

function unwrap<T>(body: unknown): T {
  return unwrapApiPayload(body) as T;
}

export class ApiClient {
  constructor(private readonly client: AxiosInstance = axiosClient) {}

  private ensureConfigured() {
    if (!API_BASE_URL) {
      throw new ApiError(
        "Cloud API is not configured. Set VITE_PUBLIC_API_URL to the API origin (without /api/v1).",
        0,
        "API_NOT_CONFIGURED",
      );
    }
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured();
    return unwrap<T>((await this.client.get<T>(buildApiUrl(url), config)).data);
  }

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured();
    return unwrap<T>((await this.client.post<T>(buildApiUrl(url), data, config)).data);
  }

  async patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured();
    return unwrap<T>((await this.client.patch<T>(buildApiUrl(url), data, config)).data);
  }

  async delete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
    this.ensureConfigured();
    return unwrap<T>((await this.client.delete<T>(buildApiUrl(url), config)).data);
  }
}

export const apiClient = new ApiClient();
export { axiosClient };
