"use client";

import { Select } from "@/components/ui/select";
import React, { useState } from "react";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils/formatters";
import { Claim } from "@/lib/types/database";

interface PaymentModalProps {
  open: boolean;
  claim: Claim | null;
  onConfirm: (paymentData: {
    amount: number;
    payment_date: string;
    payment_reference: string;
    payment_method: any;
    notes?: string;
  }) => Promise<void> | void;
  onCancel: () => void;
  loading?: boolean;
}

export function PaymentModal({
  open,
  claim,
  onConfirm,
  onCancel,
  loading = false,
}: PaymentModalProps) {
  const today = new Date().toISOString().split("T")[0];
  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(claim?.payee_payment_method || "BANK_TRANSFER");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  if (!claim) return null;

  const handleConfirm = async () => {
    if (!paymentRef.trim() || paymentRef.trim().length < 3) {
      setError("Enter the bank reference.");
      return;
    }
    if (!paymentDate) {
      setError("Choose the payment date.");
      return;
    }
    setError("");
    await onConfirm({
      amount: claim.total_amount,
      payment_date: paymentDate,
      payment_reference: paymentRef.trim(),
      payment_method: paymentMethod,
      notes: notes.trim() || undefined,
    });
  };

  const claimantName = claim.claimant_name || claim.claimant?.full_name || "Payee";
  const submitterName = claim.submitted_by?.full_name || claim.claimant?.full_name || "Claimant";

  const handleCopyAccount = () => {
    if (claim.bank_account_number) {
      navigator.clipboard.writeText(claim.bank_account_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onCancel()}>
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
        <DialogDescription>
          <span className="ref">{claim.claim_number}</span> ·{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {formatCurrency(claim.total_amount)}
          </span>
        </DialogDescription>
      </DialogHeader>

      <div className="mt-5 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-semibold">{claimantName}</p>
            {claim.jompay_details ? (
              <p className="ref text-muted-foreground">
                JomPAY {claim.jompay_details.biller_code} ·{" "}
                {claim.jompay_details.reference_1}
              </p>
            ) : (
              <p className="text-muted-foreground">
                {claim.bank_name || "Bank not given"}
                <span className="ref block text-foreground">
                  {claim.bank_account_number || "-"}
                </span>
              </p>
            )}
            {submitterName !== claimantName && (
              <p className="text-xs text-muted-foreground">
                Submitted by {submitterName}
              </p>
            )}
          </div>
          {claim.bank_account_number && !claim.jompay_details && (
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              onClick={handleCopyAccount}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="payment-date" className="block text-sm font-medium">
              Payment date
            </label>
            <Input
              id="payment-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="claims-select-1"
              className="block text-sm font-medium"
            >
              Payment method
            </label>
            <Select
              id="claims-select-1"
              value={paymentMethod}
              onValueChange={(nextValue) => setPaymentMethod(nextValue)}
              className="w-full"
            >
              <option value="JOMPAY">JomPAY</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CASH">Cash</option>
              <option value="ONLINE_BANKING">Direct bill payment</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label
              htmlFor="payment-reference"
              className="block text-sm font-medium"
            >
              Bank reference
            </label>
            <Input
              id="payment-reference"
              type="text"
              className="ref"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="payment-notes" className="block text-sm font-medium">
              Finance notes{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Input
              id="payment-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          loading={loading}
          disabled={loading || !paymentRef.trim()}
        >
          {loading ? "Saving..." : "Mark as paid"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
