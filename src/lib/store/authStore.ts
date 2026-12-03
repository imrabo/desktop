import { create } from "zustand";
import type { ApiUser } from "@/features/auth/services/authService";

interface AuthState {
  user: ApiUser | null;
  isLoading: boolean;
  isInitialized: boolean;
  setUser: (user: ApiUser | null) => void;
  setLoading: (value: boolean) => void;
  setInitialized: (value: boolean) => void;
}
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isInitialized: false,
  setUser: (user) => set({ user }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (isInitialized) => set({ isInitialized }),
}));
