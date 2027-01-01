"use client";

import { Select } from "@/components/ui/select";
import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/context";
import { iamClient } from "@/lib/domains";
import { showToast } from "@/lib/utils/toast";
import {
  MALAYSIAN_BANKS,
  maskBankAccountNumber,
  resolveCanonicalBank,
  validateBankAccountString,
} from "@/lib/constants/banks";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [phone, setPhone] = useState(user?.phone || "");
  const [bankCode, setBankCode] = useState("");
  const [bankAccountHolderName, setBankAccountHolderName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [beneficiaryNewIc, setBeneficiaryNewIc] = useState("");
  const [beneficiaryAddress, setBeneficiaryAddress] = useState("");
  const [showRawAccount, setShowRawAccount] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setPhone(user.phone || "");
      const resolved = resolveCanonicalBank(user.bank_code || user.bank_name);
      setBankCode(resolved?.swiftCode || "");
      setBankAccountHolderName(user.bank_account_holder_name || user.full_name || "");
      setBankAccountNumber(user.bank_account_number || "");
      setBeneficiaryNewIc(user.beneficiary_new_ic || "");
      setBeneficiaryAddress(user.beneficiary_address || "");
    }
  }, [user]);

  const selectedBank = resolveCanonicalBank(bankCode);

  const handleSave = async () => {
    try {
      if (!user) return;
      if (bankAccountNumber.trim()) {
        const acctCheck = validateBankAccountString(bankAccountNumber);
        if (!acctCheck.valid) {
          showToast.error(acctCheck.error || "Invalid bank account number.", "Validation Error");
          return;
        }
      }
      if (bankAccountNumber.trim() && !selectedBank) {
        showToast.error("Please select a supported bank from the directory.", "Validation Error");
        return;
      }

      setIsSaving(true);
      await iamClient.updateProfile(user.id, {
        phone: phone.trim() || null,
        bank_name: selectedBank?.name || null,
        bank_code: selectedBank?.swiftCode || null,
        bank_account_holder_name: bankAccountHolderName.trim() || user.full_name,
        bank_account_number: bankAccountNumber.replace(/[\s\-]/g, "") || null,
        beneficiary_new_ic: beneficiaryNewIc.trim() || null,
        beneficiary_address: beneficiaryAddress.trim() || null,
      });
      await refreshUser();
      setSaved(true);
      setShowRawAccount(false);
      showToast.success("Profile and reimbursement banking details updated.", "Profile Updated");
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      showToast.error(
        error instanceof Error ? error.message : "Unable to save changes.",
        "Save Error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppLayout>
      <div>
        <div className="space-y-10">
        <PageHeader
          title={user?.full_name || "My profile"}
          detail={user?.email}
        />

        <div className="space-y-2 sm:w-[calc(50%-0.625rem)]">
          <label htmlFor="profile-phone" className="block text-sm font-medium">
            Phone
          </label>
          <Input
            id="profile-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <section aria-labelledby="profile-bank-title" className="space-y-5">
          <h2 id="profile-bank-title" className="section-title">
            Bank account
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="profile-bank" className="block text-sm font-medium">
                Bank
              </label>
              <Select
                id="profile-bank"
                value={bankCode}
                onValueChange={(nextValue) => setBankCode(nextValue)}
                className="w-full"
              >
                <option value="">Choose bank</option>
                {MALAYSIAN_BANKS.map((bank) => (
                  <option key={bank.swiftCode} value={bank.swiftCode}>
                    {bank.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <label htmlFor="profile-holder" className="block text-sm font-medium">
                Account holder name
              </label>
              <Input
                id="profile-holder"
                autoComplete="name"
                value={bankAccountHolderName}
                onChange={(e) => setBankAccountHolderName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="profile-account"
                className="block text-sm font-medium"
              >
                Account number
              </label>
              {showRawAccount || !user?.bank_account_number ? (
                <Input
                  id="profile-account"
                  inputMode="text"
                  autoComplete="off"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  className="ref"
                />
              ) : (
                <button
                  type="button"
                  id="profile-account"
                  onClick={() => setShowRawAccount(true)}
                  className="flex h-11 w-full items-center justify-between rounded-lg border border-input bg-popover px-3.5 text-left"
                  aria-label="Show and edit account number"
                >
                  <span className="ref">
                    {maskBankAccountNumber(bankAccountNumber)}
                  </span>
                  <span className="font-semibold text-primary">Edit</span>
                </button>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="profile-new-ic" className="block text-sm font-medium">
                IC number{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <Input
                id="profile-new-ic"
                className="ref"
                value={beneficiaryNewIc}
                onChange={(e) => setBeneficiaryNewIc(e.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="profile-address" className="block text-sm font-medium">
                Address{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <Input
                id="profile-address"
                value={beneficiaryAddress}
                onChange={(e) => setBeneficiaryAddress(e.target.value)}
              />
            </div>
          </div>
        </section>

        <div className="flex items-center gap-4">
          <Button onClick={handleSave} loading={isSaving} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
          <p role="status" className="text-sm text-emerald-700">
            {saved && "Saved"}
          </p>
        </div>
        </div>
      </div>
    </AppLayout>
  );
}
