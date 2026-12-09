import {
  apiClient,
  clearAccessToken,
  readTokenResponse,
  setAccessToken,
} from "@/lib/api/client";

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

export const authService = {
  register: (input: { name: string; email: string; password: string; phone_number?: string }) =>
    apiClient.post<Record<string, unknown>>("/auth-user/register", input),

  verifyEmail: (email: string, otp: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/verify-email", { email, otp }),

  resendVerification: (email: string) =>
    apiClient.post<Record<string, unknown>>("/auth-user/resend-verification", { email }),

  async login(input: { email: string; password: string }) {
    const response = await apiClient.post<TokenResponse>(
      "/auth-user/login",
      input,
    );
    const token = readTokenResponse(response);
    setAccessToken(token.access_token);
    return token;
  },

  async currentUser() {
    return apiClient.get<ApiUser>("/auth-user/me");
  },

  async refresh() {
    const response = await apiClient.post<TokenResponse>(
      "/auth-user/refresh",
      {},
    );
    const token = readTokenResponse(response);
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
