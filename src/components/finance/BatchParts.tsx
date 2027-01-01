import React from "react";
import { ChevronDown } from "lucide-react";
import { badgeVariants, type BadgeProps } from "@/components/ui/badge";
import type {
  ReimbursementBatch,
  ReimbursementBatchStatus,
  ReimbursementInstructionStatus,
} from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/formatters";

type Display = { label: string; variant: BadgeProps["variant"] };

const BATCH_STATUS: Record<ReimbursementBatchStatus, Display> = {
  FINALIZED: { label: "Ready to download", variant: "warning" },
  EXPORTED: { label: "File exported", variant: "info" },
  SUBMITTED_TO_BANK: { label: "Uploaded to bank", variant: "info" },
  PARTIALLY_SETTLED: { label: "Partly paid", variant: "info" },
  SETTLED: { label: "Paid", variant: "success" },
  REJECTED: { label: "Rejected by bank", variant: "destructive" },
  VOIDED: { label: "Voided", variant: "secondary" },
};

const WAITING: Display = { label: "Waiting", variant: "info" };
const TRANSFER_STATUS: Record<ReimbursementInstructionStatus, Display> = {
  RESERVED: WAITING,
  EXPORTED: WAITING,
  SUBMITTED_TO_BANK: WAITING,
  PAID: { label: "Paid", variant: "success" },
  FAILED: { label: "Failed", variant: "destructive" },
  VOIDED: { label: "Voided", variant: "secondary" },
};

// Spans, so the chips can sit inside a line of text.
export function BatchStatusBadge({
  status,
}: {
  status: ReimbursementBatchStatus;
}) {
  const { label, variant } = BATCH_STATUS[status];
  return <span className={badgeVariants({ variant })}>{label}</span>;
}

export function TransferStatusBadge({
  status,
}: {
  status: ReimbursementInstructionStatus;
}) {
  const { label, variant } = TRANSFER_STATUS[status];
  return <span className={badgeVariants({ variant })}>{label}</span>;
}

/** The batch total, with its counts beside it. */
export function BatchFacts({
  batch,
  transferLabel,
}: {
  batch: ReimbursementBatch;
  transferLabel: string;
}) {
  const facts: [string, React.ReactNode][] = [
    ["Claims", batch.claim_count],
    [transferLabel, batch.transfer_count],
  ];
  return (
    <dl className="flex flex-wrap items-end gap-x-10 gap-y-4">
      <div className="max-sm:w-full">
        <dt className="text-xs text-muted-foreground">Total</dt>
        <dd className="whitespace-nowrap font-heading text-[2rem] font-semibold leading-tight tracking-tight tabular-nums lg:text-[2.5rem]">
          {formatCurrency(batch.total_amount)}
        </dd>
      </div>
      {facts.map(([label, value]) => (
        <div key={label} className="lg:pb-1">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
      {batch.bank_upload_reference && batch.payment_method !== "JOMPAY" && (
        <div className="min-w-0 lg:pb-1">
          <dt className="text-xs text-muted-foreground">Bank upload</dt>
          <dd className="ref font-semibold [overflow-wrap:anywhere]">
            {batch.bank_upload_reference}
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Facts only needed when checking a file against the bank's copy. */
export function BatchFileDetails({ rows }: { rows: [string, string][] }) {
  return (
    <details className="group border-t border-border pt-2">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded font-medium [&::-webkit-details-marker]:hidden">
        File details
        <ChevronDown
          aria-hidden="true"
          className="size-5 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <dl className="grid gap-4 pt-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="sm:contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="ref [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
