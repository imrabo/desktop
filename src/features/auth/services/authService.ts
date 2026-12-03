import { apiClient, axiosClient, clearAccessToken, setAccessToken } from "@/lib/api/client";

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  phone_number?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type?: string;
}

function unwrap<T>(response: unknown): T {
  if (
    response &&
    typeof response === "object" &&
    "success" in response
  ) {
    const envelope = response as { success?: boolean; data?: unknown; message?: string };
    if (envelope.success === false) throw new Error(envelope.message || "The API request failed.");
    return envelope.data as T;
  }
  return response as T;
}

function readTokenResponse(response: unknown): TokenResponse {
  // The OpenAPI contract declares a direct TokenResponse. The envelope branch
  // remains supported for deployments that wrap successful payloads.
  const payload = unwrap<unknown>(response);
  if (!payload || typeof payload !== "object" || typeof (payload as TokenResponse).access_token !== "string") {
    throw new Error("The authentication service did not return an access token.");
  }
  return payload as TokenResponse;
}

export const authService = {
  register: (input: { name: string; email: string; password: string; phone_number?: string }) =>
    apiClient.post<Record<string, unknown>>("/auth-user/register", input),

  verifyEmail: (email: string, otp: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/verify-email", { email, otp }),

  resendVerification: (email: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/resend-verification", { email }),

  async login(input: { email: string; password: string }) {
    const response = await axiosClient.post("/auth-user/login", input);
    const token = readTokenResponse(response.data);
    setAccessToken(token.access_token);
    return token;
  },

  async currentUser() {
    return unwrap<ApiUser>(await apiClient.get<unknown>("/auth-user/me"));
  },

  async refresh() {
    const response = await axiosClient.post("/auth-user/refresh", {});
    const token = readTokenResponse(response.data);
    setAccessToken(token.access_token);
    return token;
  },

  async logout() {
    try {
      await apiClient.post<Record<string, unknown>>("/auth-user/logout", {});
    } finally {
      clearAccessToken();
    }
  },

  async logoutAll() {
    try {
      await apiClient.post<Record<string, unknown>>("/auth-user/logout-all", {});
    } finally {
      clearAccessToken();
    }
  },

  forgotPassword: (email: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/forgot-password", { email }),

  resetPassword: (email: string, otp: string, new_password: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/reset-password", { email, otp, new_password }),
};
