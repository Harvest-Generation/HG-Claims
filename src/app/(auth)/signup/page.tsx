"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/layout/PasswordInput";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("invite") || searchParams.get("token");
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();

  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteData, setInviteData] = useState<{
    valid: boolean;
    error?: string;
  } | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!token) {
      setInviteData({ valid: false, error: "You need an invitation link to create an account. Ask Finance for one." });
      setLoadingInvite(false);
      return;
    }

    async function checkToken() {
      setLoadingInvite(true);
      try {
        const res = await fetch(`/api/invitations/validate?token=${encodeURIComponent(token!)}`);
        const data = await res.json();
        if (res.ok && data.valid) {
          setInviteData(data);
        } else {
          setInviteData({ valid: false, error: data.error || "This invitation link is invalid or has expired." });
        }
      } catch {
        setInviteData({ valid: false, error: "Unable to verify the invitation. Please check your network and try again." });
      } finally {
        setLoadingInvite(false);
      }
    }

    void checkToken();
  }, [token]);

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const isFormValid =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    password.length >= 8 &&
    passwordsMatch;

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/invitations/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          email: email.trim(),
          password,
          fullName: fullName.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Unable to create your account.");
      }

      // Automatically sign in
      const signedIn = await login(email.trim(), password);
      if (signedIn) {
        router.replace("/onboarding");
      } else {
        router.replace("/login");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
        {loadingInvite ? (
          <p role="status" className="text-center text-muted-foreground">
            Checking your invitation…
          </p>
        ) : !inviteData?.valid ? (
          <>
            <h1 className="page-title">Invitation needed</h1>
            <p className="mt-3 text-muted-foreground">
              {inviteData?.error || "Ask Finance for an invitation link."}
            </p>
            <Link
              href="/login"
              className={buttonVariants({
                size: "lg",
                className: "mt-8 w-full",
              })}
            >
              Go to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="page-title mb-8">Create your account</h1>
            <form className="space-y-5" onSubmit={handleSignup}>
              <div className="space-y-1.5">
                <Label htmlFor="full-name">Full name</Label>
                <Input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  disabled={busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  aria-describedby="password-hint"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={busy}
                />
                <p
                  id="password-hint"
                  className="text-xs text-muted-foreground"
                >
                  At least 8 characters
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <PasswordInput
                  id="confirm-password"
                  aria-describedby="confirm-hint"
                  aria-invalid={passwordsMismatch}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={busy}
                />
                <p
                  id="confirm-hint"
                  aria-live="polite"
                  className="text-xs text-destructive"
                >
                  {passwordsMismatch && "Passwords do not match"}
                </p>
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                size="lg"
                loading={busy}
                loadingText="Creating account…"
                disabled={!isFormValid}
                className="w-full"
              >
                Create account
              </Button>
            </form>
            <p className="mt-6 text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center rounded font-semibold text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </>
        )}
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthShell />}>
      <SignupContent />
    </Suspense>
  );
}
