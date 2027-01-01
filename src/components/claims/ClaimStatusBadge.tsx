import React from "react";
import { ClaimStatus, ReimbursementStatus } from "@/lib/types/database";
import { claimStatusDisplay } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils/cn";

interface ClaimStatusBadgeProps {
  status: ClaimStatus;
  /** Finance only: adds where the payment is. Claimants see one label. */
  reimbursementStatus?: ReimbursementStatus | null;
  className?: string;
}

const PAYMENT_DISPLAY: Partial<
  Record<ReimbursementStatus, { label: string; classes: string }>
> = {
  RESERVED_IN_BATCH: {
    label: "In a batch",
    classes: "bg-blue-100 text-blue-700",
  },
  EXPORTED_PENDING_CONFIRMATION: {
    label: "File exported",
    classes: "bg-blue-100 text-blue-700",
  },
  SUBMITTED_TO_BANK: {
    label: "Uploaded to bank",
    classes: "bg-blue-100 text-blue-700",
  },
  PAID: { label: "Paid", classes: "bg-emerald-100 text-emerald-700" },
  FAILED: { label: "Transfer failed", classes: "bg-red-100 text-red-700" },
  RELEASED: { label: "Ready to batch", classes: "bg-zinc-100 text-zinc-600" },
};

const chip =
  "inline-flex items-center whitespace-nowrap rounded-sm px-2.5 py-1 text-xs font-medium leading-tight";

export function ClaimStatusBadge({
  status,
  reimbursementStatus,
  className,
}: ClaimStatusBadgeProps) {
  const claim = claimStatusDisplay(status);
  const payment =
    reimbursementStatus &&
    (status === "APPROVED_FOR_PAYMENT" || status === "PAID")
      ? PAYMENT_DISPLAY[reimbursementStatus]
      : undefined;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={cn(chip, claim.classes, className)}>{claim.label}</span>
      {payment && (
        <span className={cn(chip, payment.classes)}>{payment.label}</span>
      )}
    </span>
  );
}
