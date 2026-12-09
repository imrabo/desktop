
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";

import {
  authService,
  type ApiUser,
} from "@/features/auth/services/authService";

import {
  clearAccessToken,
} from "@/lib/api/client";

import { useAuthStore } from "@/features/auth/store/authStore";

import {
  initializeCloudIdentity,
  clearCloudIdentity,
} from "@/features/auth/services/cloudIdentity";

import {
  registerCurrentDevice,
  revokeCurrentDevice,
} from "@/features/devices/services/deviceRegistration";

interface AuthContextValue {
  user: ApiUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;

  login: (email: string, password: string) => Promise<ApiUser>;

  register: (input: {
    name: string;
    email: string;
    password: string;
    phone_number?: string;
  }) => Promise<void>;

  verifyEmail: (email: string, otp: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;

  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;

  refreshUser: () => Promise<void>;

  forgotPassword: (email: string) => Promise<void>;

  resetPassword: (
    email: string,
    otp: string,
    password: string
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const {
    user,
    isLoading,
    isInitialized,
    setUser,
    setLoading,
    setInitialized,
  } = useAuthStore();

  const initializationRef = useRef<Promise<void> | null>(null);

  /**
   * Initialize services that depend on an authenticated user.
   */
  const initializeSecondaryServices = useCallback(
    (current: ApiUser) => {
      void initializeCloudIdentity(current).catch((error) => {
        console.warn("Cloud identity initialization failed.", error);
      });

      void registerCurrentDevice().catch((error) => {
        console.warn("Device registration failed.", error);
      });
    },
    []
  );

  /**
   * Set authenticated user and initialize dependent services.
   */
  const setAuthenticatedUser = useCallback(
    (current: ApiUser) => {
      setUser(current);
      initializeSecondaryServices(current);
    },
    [setUser, initializeSecondaryServices]
  );

  /**
   * Restore authentication session.
   */
  const restoreSession = useCallback(async () => {
    try {
      await authService.refresh();

      const current = await authService.currentUser();

      setAuthenticatedUser(current);
    } catch (error) {
      clearAccessToken();
      clearCloudIdentity();

      setUser(null);

      console.warn("Session restoration failed.", error);
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, [
    setAuthenticatedUser,
    setInitialized,
    setLoading,
    setUser,
  ]);

  /**
   * Initialize authentication only once per provider instance.
   */
  useEffect(() => {
    if (!initializationRef.current) {
      initializationRef.current = restoreSession();
    }

    return () => {
      // No cancellation here: session restoration is shared
      // and should not be duplicated during Strict Mode replay.
    };
  }, [restoreSession]);

  /**
   * Refresh current authenticated user.
   */
  const refreshUser = useCallback(async () => {
    const current = await authService.currentUser();

    setAuthenticatedUser(current);
  }, [setAuthenticatedUser]);

  /**
   * Login.
   */
  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);

      try {
        await authService.login({
          email,
          password,
        });

        const current = await authService.currentUser();

        setAuthenticatedUser(current);

        return current;
      } catch (error) {
        clearAccessToken();
        clearCloudIdentity();
        setUser(null);

        throw error;
      } finally {
        setLoading(false);
      }
    },
    [
      setAuthenticatedUser,
      setLoading,
      setUser,
    ]
  );

  /**
   * Register.
   */
  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      phone_number?: string;
    }) => {
      await authService.register(input);
    },
    []
  );

  /**
   * Verify email.
   */
  const verifyEmail = useCallback(
    async (email: string, otp: string) => {
      await authService.verifyEmail(email, otp);
    },
    []
  );

  /**
   * Resend verification email.
   */
  const resendVerification = useCallback(
    async (email: string) => {
      await authService.resendVerification(email);
    },
    []
  );

  /**
   * Common logout cleanup.
   */
  const clearAuthenticatedSession = useCallback(() => {
    clearAccessToken();
    clearCloudIdentity();
    setUser(null);
  }, [setUser]);

  /**
   * Logout current device.
   */
  const logout = useCallback(async () => {
    setLoading(true);

    try {
      await authService.logout();
    } finally {
      clearAuthenticatedSession();

      try {
        await revokeCurrentDevice();
      } catch (error) {
        console.warn("Device revocation failed.", error);
      }

      setLoading(false);
    }
  }, [
    clearAuthenticatedSession,
    setLoading,
  ]);

  /**
   * Logout all sessions.
   */
  const logoutAll = useCallback(async () => {
    setLoading(true);

    try {
      await authService.logoutAll();
    } finally {
      clearAuthenticatedSession();

      try {
        await revokeCurrentDevice();
      } catch (error) {
        console.warn("Device revocation failed.", error);
      }

      setLoading(false);
    }
  }, [
    clearAuthenticatedSession,
    setLoading,
  ]);

  /**
   * Forgot password.
   */
  const forgotPassword = useCallback(
    async (email: string) => {
      await authService.forgotPassword(email);
    },
    []
  );

  /**
   * Reset password.
   */
  const resetPassword = useCallback(
    async (
      email: string,
      otp: string,
      password: string
    ) => {
      await authService.resetPassword(
        email,
        otp,
        password
      );
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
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
    }),
    [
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
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
}
