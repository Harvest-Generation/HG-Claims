import React from "react";
import Link from "next/link";
import { BatchStatusBadge } from "@/components/finance/BatchParts";
import { Button } from "@/components/ui/button";
import type { ReimbursementBatch } from "@/lib/types/database";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Batches as rows at every width, so no column can be cut off. */
export function BatchList({
  batches,
  onConfirm,
  renderDownload,
}: {
  batches: ReimbursementBatch[];
  onConfirm: (batch: ReimbursementBatch) => void;
  renderDownload: (batch: ReimbursementBatch) => React.ReactNode;
}) {
  return (
    <ul className="divide-y divide-border">
      {batches.map((batch) => (
        <li
          key={batch.id}
          className="flex flex-col gap-3 py-4 xl:flex-row xl:items-center xl:gap-6"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link
                href={`/finance/batches/${batch.id}`}
                className="ref -my-2.5 inline-flex min-h-11 items-center whitespace-nowrap rounded font-semibold hover:text-primary hover:underline"
              >
                {batch.batch_number}
              </Link>
              <BatchStatusBadge status={batch.status} />
              <span className="ml-auto whitespace-nowrap font-semibold tabular-nums xl:hidden">
                {formatCurrency(batch.total_amount)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {[
                formatDate(batch.settled_at || batch.created_at, "d MMM yyyy"),
                count(batch.claim_count, "claim"),
                batch.payment_method !== "JOMPAY" &&
                  count(batch.transfer_count, "transfer"),
                batch.creator?.full_name,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <span className="hidden whitespace-nowrap font-semibold tabular-nums xl:block">
            {formatCurrency(batch.total_amount)}
          </span>
          <div className="flex flex-wrap items-start gap-2 xl:w-[24rem] xl:justify-end">
            {!["SETTLED", "VOIDED", "REJECTED"].includes(batch.status) && (
              <Button variant="secondary" onClick={() => onConfirm(batch)}>
                Confirm payment
              </Button>
            )}
            {batch.status !== "VOIDED" && renderDownload(batch)}
          </div>
        </li>
      ))}
    </ul>
  );
}
