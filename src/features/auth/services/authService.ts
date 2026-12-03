import { apiClient, axiosClient, clearAccessToken, setAccessToken } from "@/lib/api/client";
export interface ApiUser { id: number; name: string; email: string; phone_number?: string | null; created_at?: string; updated_at?: string; }
export interface TokenResponse { access_token: string; token_type?: string; }
function extract<T>(response: unknown): T {
  if (response && typeof response === "object" && "data" in response && (response as { data?: unknown }).data !== undefined) return (response as { data: T }).data;
  return response as T;
}
export const authService = {
  register: (input: { name: string; email: string; password: string; phone_number?: string }) => apiClient.post<Record<string, unknown>>("/auth-user/register", input),
  verifyEmail: (email: string, otp: string) => apiClient.post<Record<string, unknown>>("/auth-user/verify-email", { email, otp }),
  resendVerification: (email: string) => apiClient.post<Record<string, unknown>>("/auth-user/resend-verification", { email }),
  async login(input: { email: string; password: string }) {
    const response = await axiosClient.post("/auth-user/login", input);
    const body = extract<TokenResponse>(response.data);
    if (!body?.access_token) throw new Error("The authentication service did not return an access token.");
    setAccessToken(body.access_token); return body;
  },
  async currentUser() { return extract<ApiUser>(await apiClient.get<unknown>("/auth-user/me")); },
  async refresh() {
    const response = await axiosClient.post("/auth-user/refresh", {});
    const body = extract<TokenResponse>(response.data);
    if (!body?.access_token) throw new Error("Your session has expired. Please sign in again.");
    setAccessToken(body.access_token); return body;
  },
  async logout() { try { await apiClient.post("/auth-user/logout", {}); } finally { clearAccessToken(); } },
  async logoutAll() { try { await apiClient.post("/auth-user/logout-all", {}); } finally { clearAccessToken(); } },
  forgotPassword: (email: string) => apiClient.post<Record<string, unknown>>("/auth-user/forgot-password", { email }),
  resetPassword: (email: string, otp: string, new_password: string) => apiClient.post<Record<string, unknown>>("/auth-user/reset-password", { email, otp, new_password }),
};
