import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/hooks/AuthProvider";

export function RequireAuth() {
  const { isAuthenticated, isLoading, isInitialized } = useAuth();
  const location = useLocation();
  if (isLoading || !isInitialized) return <main className="flex min-h-svh items-center justify-center"><p className="text-sm text-muted-foreground">Loading your ImRabo workspace…</p></main>;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
