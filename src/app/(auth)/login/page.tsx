"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { isOnboardingCompleted } from "@/lib/auth/permissions";

export default function LoginPage() {
  const { login, user, isAuthenticated, isLoading, error: authError } = useAuth();
  const redirecting = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const expired = useSearchParams().get("expired") === "1";
  useEffect(() => {
    if (!isLoading && !busy && isAuthenticated && !redirecting.current) {
      redirecting.current = true;
      window.location.assign(isOnboardingCompleted(user) ? "/dashboard" : "/onboarding");
    }
  }, [isLoading, isAuthenticated, busy, user]);
  async function signIn(address: string) {
    setBusy(true);
    setError("");
    try {
      if (!(await login(address, password))) setError("Email or password is incorrect.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in. Please try again.");
    } finally { setBusy(false); }
  }
  return (
    <AuthShell>
        <h1 className="page-title mb-8">Sign in</h1>
        {expired && (
          <Alert className="mb-6">You were signed out. Sign in again to continue.</Alert>
        )}
        <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void signIn(email); }}>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required disabled={busy || isLoading} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="-my-3 inline-flex min-h-11 items-center rounded font-medium text-primary hover:underline">Forgot?</Link>
            </div>
            <Input id="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required disabled={busy} />
          </div>
          {(error || authError) && <p role="alert" className="text-sm text-destructive">{error || authError}</p>}
          <Button size="lg" disabled={isLoading} loading={busy} loadingText="Signing in…" className="w-full" type="submit">
            Sign in
          </Button>
        </form>
    </AuthShell>
  );
}
