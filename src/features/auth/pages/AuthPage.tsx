import { useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth/hooks/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = "login" | "register" | "verify" | "forgot" | "reset";
export default function AuthPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoading, login, register, verifyEmail, resendVerification, forgotPassword, resetPassword } = useAuth();
  const routeMode: Mode = location.pathname === "/register" ? "register" : location.pathname === "/verify-email" ? "verify" : location.pathname === "/forgot-password" ? "forgot" : location.pathname === "/reset-password" ? "reset" : "login";
  const [mode, setMode] = useState<Mode>(routeMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isLoading && user) return <Navigate to="/chat" replace />;
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
        const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
        navigate(from && from !== "/login" ? from : "/chat", { replace: true });
      } else if (mode === "register") {
        await register({ name, email, password });
        setMode("verify"); setNotice("Account created. Enter the six-digit code sent to your email.");
      } else if (mode === "verify") {
        await verifyEmail(email, otp); setNotice("Email verified. You can now sign in."); setMode("login");
      } else if (mode === "forgot") {
        await forgotPassword(email); setMode("reset"); setNotice("Password reset code sent, if the account exists.");
      } else {
        await resetPassword(email, otp, password); setMode("login"); setOtp(""); setPassword(""); setNotice("Password updated. Sign in with your new password.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The request failed."); }
    finally { setBusy(false); }
  }
  const title = mode === "login" ? "Sign in to ImRabo" : mode === "register" ? "Create your account" : mode === "verify" ? "Verify your email" : mode === "forgot" ? "Reset your password" : "Choose a new password";
  return <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10"><section className="w-full max-w-md space-y-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
    <header className="space-y-2 text-center"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">I</div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="text-sm text-muted-foreground">Your personal AI workspace.</p></header>
    <form className="space-y-4" onSubmit={submit}>
      {mode === "register" && <div className="space-y-2"><Label htmlFor="name">Name</Label><Input id="name" value={name} onChange={e => setName(e.target.value)} minLength={3} required /></div>}
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
      {(mode === "login" || mode === "register" || mode === "reset") && <div className="space-y-2"><Label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</Label><Input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /></div>}
      {(mode === "verify" || mode === "reset") && <div className="space-y-2"><Label htmlFor="otp">Six-digit verification code</Label><Input id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} required /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
      <Button className="w-full" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "verify" ? "Verify email" : mode === "forgot" ? "Send reset code" : "Update password"}</Button>
    </form>
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
      {mode !== "login" && <button type="button" className="text-primary hover:underline" onClick={() => { setError(""); setNotice(""); setMode("login"); navigate("/login", { replace: true }); }}>Sign in</button>}
      {mode === "login" && <><button type="button" className="text-primary hover:underline" onClick={() => { setMode("register"); navigate("/register"); }}>Create account</button><button type="button" className="text-primary hover:underline" onClick={() => { setMode("forgot"); navigate("/forgot-password"); }}>Forgot password?</button></>}
      {mode === "verify" && <button type="button" className="text-primary hover:underline" onClick={async () => { setError(""); try { await resendVerification(email); setNotice("A new verification code has been requested."); } catch (e) { setError(e instanceof Error ? e.message : "Unable to resend code."); } }}>Resend code</button>}
    </div>
  </section></main>;
}
