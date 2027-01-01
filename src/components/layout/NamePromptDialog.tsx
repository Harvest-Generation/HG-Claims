"use client";

import { Select } from "@/components/ui/select";
import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/context";
import { iamClient } from "@/lib/domains";
import { isRealFullName } from "@/lib/auth/permissions";
import {
  MALAYSIAN_BANKS,
  resolveCanonicalBank,
  validateBankAccountString,
} from "@/lib/constants/banks";
import {
  Dialog,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { showToast } from "@/lib/utils/toast";

export function NamePromptDialog() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const isMultiUser = false;
  const [bankCode, setBankCode] = useState("");
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const hasValidName = Boolean(
    user && isRealFullName(user.full_name, user.email)
  );
  const resolvedUserBank = resolveCanonicalBank(
    user?.bank_code || user?.bank_name
  );
  const hasValidBank = Boolean(
    resolvedUserBank &&
      user?.bank_account_number &&
      validateBankAccountString(user.bank_account_number).valid
  );

  // Prompt popup after account creation if:
  // 1. User lacks a real full name, OR
  // 2. Account is NOT a multi-user account and lacks bank / bank account number
  const needsProfilePopup = Boolean(
    user && (!hasValidName || (!user.is_multi_user && !hasValidBank))
  );

  useEffect(() => {
    if (user) {
      const validName = isRealFullName(user.full_name, user.email);
      setFullName(validName ? user.full_name : "");
      setPhone(user.phone || "");
      const resolved = resolveCanonicalBank(user.bank_code || user.bank_name);
      setBankCode(resolved?.swiftCode || "");
      setBankAccountHolderName(
        user.bank_account_holder_name || (validName ? user.full_name : "")
      );
      setBankAccountNumber(user.bank_account_number || "");
    }
  }, [user]);

  if (!needsProfilePopup) {
    return null;
  }

  const emailAlias = user?.email ? user.email.split("@")[0] : "";
  const selectedBank = resolveCanonicalBank(bankCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();

    if (!trimmed) {
      setError("Full name is required.");
      return;
    }

    if (!isRealFullName(trimmed, user?.email)) {
      setError(
        `"${trimmed}" is your email alias. Please enter your actual full name (e.g. Pastor David Tan).`
      );
      return;
    }

    let normalizedAccount = "";
    let holderName = "";

    if (!isMultiUser) {
      if (!selectedBank) {
        setError("Please select your reimbursement bank from the directory.");
        return;
      }
      const acctValidation = validateBankAccountString(bankAccountNumber);
      if (!acctValidation.valid) {
        setError(
          acctValidation.error || "Please enter a valid bank account number."
        );
        return;
      }
      normalizedAccount = acctValidation.normalized;
      holderName = bankAccountHolderName.trim() || trimmed;
    }

    setIsSaving(true);
    setError("");

    try {
      await iamClient.completeOnboarding({
        full_name: trimmed,
        phone: phone.trim() || undefined,
        ...(selectedBank && !isMultiUser
          ? {
              bank_name: selectedBank.name,
              bank_code: selectedBank.swiftCode,
              bank_account_holder_name: holderName,
              bank_account_number: normalizedAccount,
            }
          : {}),
      });
      await refreshUser();
      showToast.success(
        "Your profile is ready.",
        "Profile Saved"
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to save your profile."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open>
      <DialogHeader>
        <DialogTitle>Finish setting up</DialogTitle>
        <DialogDescription>
          Approved claims are paid into this bank account.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="modal-fullname">
              {isMultiUser ? "Account name" : "Full name"}
            </Label>
            <Input
              id="modal-fullname"
              type="text"
              autoComplete="name"
              autoFocus
              aria-describedby={
                emailAlias && !hasValidName ? "modal-fullname-hint" : undefined
              }
              value={fullName}
              onChange={(e) => {
                const val = e.target.value;
                if (!bankAccountHolderName || bankAccountHolderName === fullName) {
                  setBankAccountHolderName(val);
                }
                setFullName(val);
                if (error) setError("");
              }}
              required
              disabled={isSaving}
            />
            {emailAlias && !hasValidName && (
              <p
                id="modal-fullname-hint"
                className="text-xs text-muted-foreground"
              >
                Your real name, not {emailAlias}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="modal-phone">Mobile phone (optional)</Label>
            <Input
              id="modal-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>

        {/* Shared accounts have no bank details of their own. */}
        {!isMultiUser && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="modal-bank-code">Bank</Label>
              <Select
                id="modal-bank-code"
                value={bankCode}
                onValueChange={(nextValue) => {
                  setBankCode(nextValue);
                  if (error) setError("");
                }}
                required={!isMultiUser}
                disabled={isSaving}
                className="w-full"
              >
                <option value="" disabled>
                  Choose a bank
                </option>
                {MALAYSIAN_BANKS.map((bank) => (
                  <option key={bank.swiftCode} value={bank.swiftCode}>
                    {bank.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="modal-bank-holder">Account holder name</Label>
                <Input
                  id="modal-bank-holder"
                  type="text"
                  aria-describedby="modal-holder-hint"
                  value={bankAccountHolderName}
                  onChange={(e) => setBankAccountHolderName(e.target.value)}
                  required={!isMultiUser}
                  disabled={isSaving}
                />
                <p
                  id="modal-holder-hint"
                  className="text-xs text-muted-foreground"
                >
                  Exactly as your bank has it
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="modal-bank-account">Account number</Label>
                <Input
                  id="modal-bank-account"
                  type="text"
                  inputMode="numeric"
                  value={bankAccountNumber}
                  onChange={(e) => {
                    setBankAccountNumber(e.target.value);
                    if (error) setError("");
                  }}
                  required={!isMultiUser}
                  disabled={isSaving}
                  className="ref"
                />
              </div>
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button
            type="submit"
            loading={isSaving}
            loadingText="Saving…"
            disabled={!fullName.trim()}
          >
            Save profile
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
