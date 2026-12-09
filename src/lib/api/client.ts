
import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const API_PREFIX = "/api/v1";
const API_TIMEOUT = 30_000;

const configuredBaseUrl = import.meta.env.VITE_PUBLIC_API_URL?.trim();

/**
 * Normalize the configured API URL to an origin.
 *
 * Supported:
 * https://api.example.com
 * https://api.example.com/
 * https://api.example.com/api/v1
 * https://api.example.com/api/v1/
 *
 * The returned value never contains /api/v1.
 */
function normalizeApiOrigin(value?: string): string | undefined {
  if (!value) return undefined;

  const normalized = value
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api\/v1$/i, "")
    .replace(/\/+$/, "");

  if (!normalized) return undefined;

  try {
    const url = new URL(normalized);

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("Unsupported API URL protocol.");
    }

    // API configuration must contain an origin, not an arbitrary path.
    if (url.pathname !== "/" || url.search || url.hash) {
      throw new Error(
        "VITE_PUBLIC_API_URL must be an API origin, optionally ending in /api/v1.",
      );
    }

    return url.origin;
  } catch (error) {
    if (error instanceof Error) {
      console.error("Invalid VITE_PUBLIC_API_URL:", error.message);
    }
    return undefined;
  }
}

const API_BASE_URL = normalizeApiOrigin(configuredBaseUrl);

if (!API_BASE_URL) {
  console.warn(
    "VITE_PUBLIC_API_URL is not configured or invalid. Cloud account features will be unavailable.",
  );
}

/* -------------------------------------------------------------------------- */
/* Errors                                                                     */
/* -------------------------------------------------------------------------- */

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 500,
    public readonly code = "API_ERROR",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/* -------------------------------------------------------------------------- */
/* Authentication Token Management                                           */
/* -------------------------------------------------------------------------- */

let accessToken: string | null = null;

/**
 * Shared refresh promise prevents multiple simultaneous refresh requests.
 */
let refreshPromise: Promise<string | null> | null = null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
};

export const getAccessToken = (): string | null => accessToken;

export const clearAccessToken = (): void => {
  accessToken = null;
};

/* -------------------------------------------------------------------------- */
/* API Response Types                                                         */
/* -------------------------------------------------------------------------- */

type ApiEnvelope = {
  success?: unknown;
  data?: unknown;
  message?: unknown;
};

type TokenPayload = {
  access_token?: unknown;
  token_type?: unknown;
};

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

/* -------------------------------------------------------------------------- */
/* URL Handling                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Returns a request path with exactly one /api/v1 prefix.
 *
 * Examples:
 * users                 -> /api/v1/users
 * /users                -> /api/v1/users
 * /api/v1/users         -> /api/v1/users
 * api/v1/users          -> /api/v1/users
 */
export function buildApiUrl(path: string): string {
  const normalizedPath = path.trim().replace(/^\/+/, "");

  if (!normalizedPath) {
    return API_PREFIX;
  }

  if (
    normalizedPath.toLowerCase() === API_PREFIX.slice(1) ||
    normalizedPath.toLowerCase().startsWith(
      `${API_PREFIX.slice(1)}/`,
    )
  ) {
    return `/${normalizedPath}`;
  }

  return `${API_PREFIX}/${normalizedPath}`;
}

/**
 * IMPORTANT:
 * Axios baseURL contains only the origin.
 * API_PREFIX is added exclusively by buildApiUrl().
 *
 * This prevents:
 * /api/v1/api/v1/
 */
function buildApiBaseUrl(): string | undefined {
  return API_BASE_URL;
}

/**
 * Builds an absolute API URL for requests that bypass axiosClient.
 */
function buildAbsoluteApiUrl(path: string): string {
  if (!API_BASE_URL) {
    throw new ApiError(
      "Cloud API is not configured. Set VITE_PUBLIC_API_URL.",
      0,
      "API_NOT_CONFIGURED",
    );
  }

  return `${API_BASE_URL}${buildApiUrl(path)}`;
}

/**
 * Throws a consistent configuration error before cloud API requests.
 */
function ensureConfigured(): void {
  if (!API_BASE_URL) {
    throw new ApiError(
      "Cloud API is not configured. Set VITE_PUBLIC_API_URL to the API origin, optionally ending in /api/v1.",
      0,
      "API_NOT_CONFIGURED",
    );
  }
}

/* -------------------------------------------------------------------------- */
/* API Response Parsing                                                       */
/* -------------------------------------------------------------------------- */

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
      400,
      "API_REQUEST_FAILED",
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

/**
 * Extracts and validates the access token from an authentication response.
 */
export function readTokenResponse(body: unknown): {
  access_token: string;
  token_type?: string;
} {
  const payload = unwrapApiPayload(body);

  if (!payload || typeof payload !== "object") {
    throw new ApiError(
      "The authentication service did not return an access token.",
      502,
      "AUTH_TOKEN_MISSING",
    );
  }

  const tokenPayload = payload as TokenPayload;
  const token = tokenPayload.access_token;

  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(
      "The authentication service did not return an access token.",
      502,
      "AUTH_TOKEN_MISSING",
    );
  }

  if (
    tokenPayload.token_type !== undefined &&
    typeof tokenPayload.token_type !== "string"
  ) {
    throw new ApiError(
      "The authentication service returned an invalid token type.",
      502,
      "AUTH_TOKEN_INVALID",
    );
  }

  return {
    access_token: token,
    ...(typeof tokenPayload.token_type === "string"
      ? { token_type: tokenPayload.token_type }
      : {}),
  };
}

function unwrap<T>(body: unknown): T {
  return unwrapApiPayload(body) as T;
}

/* -------------------------------------------------------------------------- */
/* Axios Instance                                                             */
/* -------------------------------------------------------------------------- */

export const axiosClient: AxiosInstance = axios.create({
  // Origin only. Never append /api/v1 here.
  baseURL: buildApiBaseUrl(),
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/* -------------------------------------------------------------------------- */
/* Request Interceptor                                                        */
/* -------------------------------------------------------------------------- */

axiosClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    } else {
      delete config.headers.Authorization;
    }

    return config;
  },
);

/* -------------------------------------------------------------------------- */
/* Refresh Token                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Refreshes the access token using the refresh cookie.
 *
 * Concurrent requests share one refresh operation.
 *
 * Returns:
 * - access token when refresh succeeds
 * - null when refresh is rejected with 401
 *
 * Network errors and server errors are propagated.
 */
async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  if (!API_BASE_URL) {
    return null;
  }

  refreshPromise = (async (): Promise<string | null> => {
    try {
      const response = await axios.post(
        buildAbsoluteApiUrl("/auth-user/refresh"),
        {},
        {
          withCredentials: true,
          timeout: API_TIMEOUT,
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        },
      );

      const token = readTokenResponse(response.data);

      setAccessToken(token.access_token);

      return token.access_token;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        clearAccessToken();
        return null;
      }

      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/* -------------------------------------------------------------------------- */
/* Response Error Parsing                                                     */
/* -------------------------------------------------------------------------- */

function getApiError(error: AxiosError): ApiError {
  const body = error.response?.data as
    | Record<string, unknown>
    | undefined;

  const detail = body?.detail;

  const detailMessage =
    typeof detail === "string"
      ? detail
      : Array.isArray(detail)
        ? detail
            .map((item) => {
              if (
                item &&
                typeof item === "object" &&
                "msg" in item
              ) {
                return String(
                  (item as { msg: unknown }).msg,
                );
              }

              return String(item);
            })
            .join("; ")
        : undefined;

  const message =
    (typeof body?.message === "string" && body.message) ||
    detailMessage ||
    error.message ||
    "The request could not be completed.";

  return new ApiError(
    message,
    error.response?.status ?? 0,
    String(body?.code ?? "HTTP_ERROR"),
    detail ?? body?.errors,
  );
}

/* -------------------------------------------------------------------------- */
/* Response Interceptor                                                       */
/* -------------------------------------------------------------------------- */

axiosClient.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const original = error.config as
      | RetryableRequestConfig
      | undefined;

    if (!original) {
      return Promise.reject(getApiError(error));
    }

    const requestUrl = original.url ?? "";

    const isAuthenticationEndpoint =
      requestUrl.includes("/auth-user/login") ||
      requestUrl.includes("/auth-user/refresh") ||
      requestUrl.includes("/auth-user/register");

    const shouldRefresh =
      error.response?.status === 401 &&
      !original._retry &&
      !isAuthenticationEndpoint;

    if (shouldRefresh) {
      original._retry = true;

      try {
        const token = await refreshAccessToken();

        if (token) {
          original.headers.Authorization = `Bearer ${token}`;

          return axiosClient(original);
        }

        clearAccessToken();
      } catch (refreshError) {
        return Promise.reject(
          refreshError instanceof ApiError
            ? refreshError
            : axios.isAxiosError(refreshError)
              ? getApiError(refreshError)
              : refreshError,
        );
      }
    }

    return Promise.reject(getApiError(error));
  },
);

/* -------------------------------------------------------------------------- */
/* API Client                                                                 */
/* -------------------------------------------------------------------------- */

export class ApiClient {
  constructor(
    private readonly client: AxiosInstance = axiosClient,
  ) {}

  async get<T>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    ensureConfigured();

    const response = await this.client.get<T>(
      buildApiUrl(url),
      config,
    );

    return unwrap<T>(response.data);
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    ensureConfigured();

    const response = await this.client.post<T>(
      buildApiUrl(url),
      data,
      config,
    );

    return unwrap<T>(response.data);
  }

  async patch<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    ensureConfigured();

    const response = await this.client.patch<T>(
      buildApiUrl(url),
      data,
      config,
    );

    return unwrap<T>(response.data);
  }

  async delete<T = void>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    ensureConfigured();

    const response = await this.client.delete<T>(
      buildApiUrl(url),
      config,
    );

    return unwrap<T>(response.data);
  }
}

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

export const apiClient = new ApiClient();
