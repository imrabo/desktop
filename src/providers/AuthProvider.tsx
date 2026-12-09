import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { authService, type ApiUser } from "@/features/auth/services/authService";
import { clearAccessToken } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/authStore";
import { initializeCloudIdentity, clearCloudIdentity } from "@/features/auth/services/cloudIdentity";
import { registerCurrentDevice, revokeCurrentDevice } from "@/features/devices/services/deviceRegistration";

interface AuthContextValue {
  user: ApiUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  login: (email: string, password: string) => Promise<ApiUser>;
  register: (input: { name: string; email: string; password: string; phone_number?: string }) => Promise<void>;
  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, otp: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, isLoading, isInitialized, setUser, setLoading, setInitialized } = useAuthStore();
  const initializationAttempted = useRef(false);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await authService.currentUser());
    } catch (error) {
      clearAccessToken();
      setUser(null);
      throw error;
    }
  }, [setUser]);

  const initializeSecondaryServices = useCallback((current: ApiUser) => {
    void initializeCloudIdentity(current).catch((error) => {
      console.warn("Cloud workspace initialization failed.", error);
    });
    void registerCurrentDevice().catch((error) => {
      console.warn("Device registration failed.", error);
    });
  }, []);

  useEffect(() => {
    if (initializationAttempted.current) return;
    initializationAttempted.current = true;

    let mounted = true;

    const restoreSession = async () => {
      try {
        await authService.refresh();
        const current = await authService.currentUser();
        if (mounted) {
          setUser(current);
          initializeSecondaryServices(current);
        }
      } catch {
        clearAccessToken();
        clearCloudIdentity();
        if (mounted) setUser(null);
      } finally {
        if (mounted) {
          setLoading(false);
          setInitialized(true);
        }
      }
    };

    void restoreSession();

    return () => {
      mounted = false;
    };
  }, [initializeSecondaryServices, setInitialized, setLoading, setUser]);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      await authService.login({ email, password });
      const current = await authService.currentUser();
      setUser(current);
      initializeSecondaryServices(current);
      return current;
    } catch (error) {
      clearAccessToken();
      throw error;
    } finally {
      setLoading(false);
    }
  }, [initializeSecondaryServices, setLoading, setUser]);

  const register = useCallback(async (input: { name: string; email: string; password: string; phone_number?: string }) => {
    await authService.register(input);
  }, []);

  const verifyEmail = useCallback(async (email: string, otp: string) => {
    await authService.verifyEmail(email, otp);
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    await authService.resendVerification(email);
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await authService.logout();
    } finally {
      clearCloudIdentity();
      void revokeCurrentDevice().catch(() => undefined);
      setUser(null);
      setLoading(false);
    }
  }, [setLoading, setUser]);

  const logoutAll = useCallback(async () => {
    setLoading(true);
    try {
      await authService.logoutAll();
    } finally {
      clearCloudIdentity();
      void revokeCurrentDevice().catch(() => undefined);
      setUser(null);
      setLoading(false);
    }
  }, [setLoading, setUser]);

  const forgotPassword = useCallback(async (email: string) => {
    await authService.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(async (email: string, otp: string, password: string) => {
    await authService.resetPassword(email, otp, password);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    isInitialized,
    login,
    register,
    verifyEmail,
    resendVerification,
    logout,
    logoutAll,
    refreshUser,
    forgotPassword,
    resetPassword,
  }), [
    user,
    isLoading,
    isInitialized,
    login,
    register,
    verifyEmail,
    resendVerification,
    logout,
    logoutAll,
    refreshUser,
    forgotPassword,
    resetPassword,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
