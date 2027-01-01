"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "./PasswordInput";
import { AuthShell } from "@/components/layout/AuthShell";

export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (reset) {
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmation) {
        setError("Passwords do not match.");
        return;
      }
    }

    setBusy(true);
    try {
      const client = createClient();
      if (reset) {
        const { data: { user } } = await client.auth.getUser();
        if (!user) throw new Error("This link has expired or is invalid. Request a new password reset link.");
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        await client.auth.signOut();
      } else {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + "/auth/callback?next=/reset-password",
        });
        if (error) throw error;
      }
      setDone(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to complete the request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
        {done ? (
          <>
            <h1 className="page-title">
              {reset ? "Password updated" : "Check your inbox"}
            </h1>
            {!reset && (
              <p className="mt-3 break-words text-muted-foreground">
                If {email || "your address"} has an account, a reset link is on
                its way.
              </p>
            )}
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
            <h1 className="page-title mb-8">
              {reset ? "Set new password" : "Forgot password"}
            </h1>
            <form onSubmit={submit} className="space-y-5">
              {reset ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-password">New password</Label>
                    <PasswordInput
                      id="new-password"
                      aria-describedby="new-password-hint"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={busy}
                    />
                    <p
                      id="new-password-hint"
                      className="text-xs text-muted-foreground"
                    >
                      At least 8 characters
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirm-password">
                      Confirm new password
                    </Label>
                    <PasswordInput
                      id="confirm-password"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                      required
                      disabled={busy}
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="recovery-email">Email address</Label>
                  <Input
                    id="recovery-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={busy}
                  />
                </div>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button
                size="lg"
                loading={busy}
                loadingText={reset ? "Saving…" : "Sending…"}
                className="w-full"
                type="submit"
              >
                {reset ? "Save new password" : "Send reset link"}
              </Button>
            </form>
            <Link
              href="/login"
              className="-ml-1.5 mt-4 inline-flex min-h-11 items-center gap-1 rounded pr-2 font-medium text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
              Back to sign in
            </Link>
          </>
        )}
    </AuthShell>
  );
}
