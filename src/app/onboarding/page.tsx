"use client";


import { Select } from "@/components/ui/select";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { iamClient } from "@/lib/domains";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/layout/PasswordInput";
import { AuthShell } from "@/components/layout/AuthShell";
import { showToast } from "@/lib/utils/toast";
import { isRealFullName } from "@/lib/auth/permissions";
import {
  MALAYSIAN_BANKS,
  resolveCanonicalBank,
  validateBankAccountString,
} from "@/lib/constants/banks";

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isInviteFlow = searchParams.get("invite") === "1";
  const { user, refreshUser, isLoading } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const isMultiUser = false;
  const [bankCode, setBankCode] = useState("");
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [beneficiaryNewIc, setBeneficiaryNewIc] = useState("");
  const [beneficiaryAddress, setBeneficiaryAddress] = useState("");
  const [showOptionalBankFields, setShowOptionalBankFields] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
      return;
    }
    if (!isLoading) {
      if (!user) {
        router.replace("/login");
      } else if (
        !isInviteFlow &&
        user.onboarding_completed_at &&
        isRealFullName(user.full_name, user.email)
      ) {
        router.replace("/dashboard");
      } else {
        if (user.full_name && isRealFullName(user.full_name, user.email)) {
          setFullName(user.full_name);
          setBankAccountHolderName(user.bank_account_holder_name || user.full_name);
        }
        if (user.phone) {
          setPhone(user.phone);
        }
        const resolved = resolveCanonicalBank(user.bank_code || user.bank_name);
        if (resolved) {
          setBankCode(resolved.swiftCode);
        }
        if (user.bank_account_number) {
          setBankAccountNumber(user.bank_account_number);
        }
      }
    }
  }, [user, isLoading, isInviteFlow, router]);

  const selectedBank = resolveCanonicalBank(bankCode);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (!trimmed) {
      setError("Please enter your full name.");
      return;
    }

    if (!isRealFullName(trimmed, user?.email)) {
      setError("Please enter your actual full name rather than your email username.");
      return;
    }

    let normalizedAccount = "";
    let holderName = "";

    if (!isMultiUser) {
      if (!selectedBank) {
        setError("Please select your reimbursement bank from the directory.");
        return;
      }

      const acctCheck = validateBankAccountString(bankAccountNumber);
      if (!acctCheck.valid) {
        setError(acctCheck.error || "Please enter a valid bank account number.");
        return;
      }

      holderName = bankAccountHolderName.trim() || trimmed;
      if (!holderName) {
        setError("Please enter the legal account-holder name as registered with your bank.");
        return;
      }
      normalizedAccount = acctCheck.normalized;
    }

    if (isInviteFlow) {
      if (password.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setBusy(true);
    setError("");

    try {
      // Email invitations create an account without a password.
      if (isInviteFlow) {
        const client = createClient();
        const { error: pwError } = await client.auth.updateUser({
          password,
          data: { full_name: trimmed },
        });
        if (pwError) throw pwError;
      }

      // 2. Complete onboarding in IAM domain client including verified payee bank details
      await iamClient.completeOnboarding({
        full_name: trimmed,
        phone: phone.trim() || undefined,
        ...(selectedBank && !isMultiUser
          ? {
              bank_name: selectedBank.name,
              bank_code: selectedBank.swiftCode,
              bank_account_holder_name: holderName,
              bank_account_number: normalizedAccount,
              beneficiary_new_ic: beneficiaryNewIc.trim() || undefined,
              beneficiary_address: beneficiaryAddress.trim() || undefined,
            }
          : {}),
      });

      // 3. Refresh auth context so user state is updated
      await refreshUser();

      // 4. Flash welcome toast
      showToast.flashSuccess(
        "Your profile is ready.",
        "Registration Complete"
      );

      // 5. Navigate to dashboard
      router.replace("/dashboard");
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to complete registration. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  if (isLoading || !user) {
    return (
      <AuthShell>
        <p role="status" className="text-muted-foreground">
          Loading your account…
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
        <h1 className="page-title">Finish setting up</h1>
        <p className="mt-2 break-words text-muted-foreground">{user.email}</p>

        <form className="mt-8 space-y-10" onSubmit={handleSubmit}>
          <section aria-labelledby="about-you" className="space-y-4">
            <h2 id="about-you" className="section-title">
              About you
            </h2>
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!bankAccountHolderName || bankAccountHolderName === fullName) {
                    setBankAccountHolderName(val);
                  }
                  setFullName(val);
                }}
                required
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Mobile phone (optional)</Label>
              <Input
                id="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={busy}
              />
            </div>
          </section>

          {!isMultiUser && (
            <section aria-labelledby="bank-details" className="space-y-4">
              <div>
                <h2 id="bank-details" className="section-title">
                  Bank details
                </h2>
                <p className="mt-1 text-muted-foreground">
                  Approved claims are paid into this account.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankCode">Bank</Label>
                <Select
                  id="bankCode"
                  value={bankCode}
                  onValueChange={(nextValue) => setBankCode(nextValue)}
                  required={!isMultiUser}
                  disabled={busy}
                  className="w-full"
                >
                  <option value="">Choose a bank</option>
                  {MALAYSIAN_BANKS.map((bank) => (
                    <option key={bank.swiftCode} value={bank.swiftCode}>
                      {bank.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankAccountHolderName">
                  Account holder name
                </Label>
                <Input
                  id="bankAccountHolderName"
                  type="text"
                  aria-describedby="holder-hint"
                  value={bankAccountHolderName}
                  onChange={(e) => setBankAccountHolderName(e.target.value)}
                  required={!isMultiUser}
                  disabled={busy}
                />
                <p id="holder-hint" className="text-xs text-muted-foreground">
                  Exactly as your bank has it
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankAccountNumber">Account number</Label>
                <Input
                  id="bankAccountNumber"
                  type="text"
                  inputMode="numeric"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  required={!isMultiUser}
                  disabled={busy}
                  className="ref"
                />
              </div>

              <button
                type="button"
                aria-expanded={showOptionalBankFields}
                onClick={() => setShowOptionalBankFields(!showOptionalBankFields)}
                className="inline-flex min-h-11 items-center rounded font-semibold text-primary hover:underline"
              >
                {showOptionalBankFields
                  ? "Hide IC and address"
                  : "Add IC and address (optional)"}
              </button>
              {showOptionalBankFields && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="beneficiaryNewIc">IC number</Label>
                    <Input
                      id="beneficiaryNewIc"
                      type="text"
                      value={beneficiaryNewIc}
                      onChange={(e) => setBeneficiaryNewIc(e.target.value)}
                      disabled={busy}
                      className="ref"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="beneficiaryAddress">Address</Label>
                    <Input
                      id="beneficiaryAddress"
                      type="text"
                      placeholder="City, state"
                      value={beneficiaryAddress}
                      onChange={(e) => setBeneficiaryAddress(e.target.value)}
                      disabled={busy}
                    />
                  </div>
                </>
              )}
            </section>
          )}

          {isInviteFlow && (
            <section aria-labelledby="your-password" className="space-y-4">
              <h2 id="your-password" className="section-title">
                Password
              </h2>
              <div className="space-y-1.5">
                <Label htmlFor="password">New password</Label>
                <PasswordInput
                  id="password"
                  aria-describedby="password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={busy}
                />
                <p id="password-hint" className="text-xs text-muted-foreground">
                  At least 8 characters
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <PasswordInput
                  id="confirmPassword"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={busy}
                />
              </div>
            </section>
          )}

          <div className="space-y-4">
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button
              size="lg"
              loading={busy}
              loadingText="Saving…"
              className="w-full"
              type="submit"
            >
              Finish setup
            </Button>
          </div>
        </form>
    </AuthShell>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<AuthShell />}>
      <OnboardingContent />
    </Suspense>
  );
}
