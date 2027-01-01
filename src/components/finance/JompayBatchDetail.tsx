"use client";
import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { financeClient, workspaceStore } from "@/lib/domains";
import { getJompayReviewRows } from "@/lib/banking/jompay";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";
import type { ReimbursementBatch } from "@/lib/types/database";
import { BatchFileDownloadButton } from "./BatchFileDownloadButton";
import {
  BatchFacts,
  BatchFileDetails,
  BatchStatusBadge,
  TransferStatusBadge,
} from "./BatchParts";

export function JompayBatchDetail({ batch }: { batch: ReimbursementBatch }) {
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [uploadReference, setUploadReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await Promise.all([
        workspaceStore.refreshDomain("/api/v1/claims"),
        workspaceStore.refreshDomain("/api/v1/finance"),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update batch.");
    } finally {
      setBusy(false);
    }
  }
  // The same rows, in the same order, as the file the bank receives.
  const rows = getJompayReviewRows(batch);
  const bills = [...(batch.instructions || [])].sort(
    (a, b) => a.line_order - b.line_order,
  );
  const isOpen = (status: string) =>
    !["PAID", "FAILED", "VOIDED"].includes(status) && batch.status !== "VOIDED";
  const hasOpenBills = bills.some((bill) => isOpen(bill.status));
  const canVoid =
    !["SETTLED", "VOIDED"].includes(batch.status) &&
    !bills.some((bill) => bill.status === "PAID");

  return (
    <AppLayout>
      <div className="claim-page space-y-10 lg:space-y-12">
        <div className="space-y-8">
          <PageHeader
            back={{
              href: "/finance/claims?method=JOMPAY&view=files",
              label: "JomPAY reimbursements",
            }}
            title={
              <span className="whitespace-nowrap slashed-zero">
                {batch.batch_number}
              </span>
            }
            detail={
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <BatchStatusBadge status={batch.status} />
                {formatDate(batch.created_at)}
              </span>
            }
          />
          {error && <Alert variant="destructive">{error}</Alert>}
          <BatchFacts batch={batch} transferLabel="Bills" />
        </div>

        <section className="space-y-5">
          <h2 className="section-title">Bank file and upload</h2>
          {batch.status !== "VOIDED" && (
            <BatchFileDownloadButton
              batch={batch}
              variant={batch.status === "FINALIZED" ? "default" : "outline"}
            />
          )}
          {batch.bank_uploaded_at && (
            <p>Bank upload recorded: {batch.bank_upload_reference}</p>
          )}
          {batch.status === "EXPORTED" && (
            <div className="max-w-xl space-y-2">
              <label
                className="block font-medium"
                htmlFor="jompay-upload-reference"
              >
                Bank upload reference
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="jompay-upload-reference"
                  className="ref"
                  value={uploadReference}
                  onChange={(e) => setUploadReference(e.target.value)}
                />
                <Button
                  disabled={busy || !uploadReference.trim()}
                  onClick={() =>
                    void run(async () => {
                      await financeClient.recordBatchBankUpload({
                        batch_id: batch.id,
                        bank_upload_reference: uploadReference.trim(),
                      });
                      await workspaceStore.refreshDomain("/api/v1/finance");
                    })
                  }
                >
                  Record Bank Upload
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-5">
          <div>
            <h2 className="section-title">Bills</h2>
            {hasOpenBills && (
              <p className="mt-1 text-muted-foreground">
                Confirm only after the bank has paid.
              </p>
            )}
          </div>
          {(hasOpenBills || canVoid) && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="jompay-payment-reference"
                  className="block font-medium"
                >
                  Payment confirmation reference
                </label>
                <Input
                  id="jompay-payment-reference"
                  className="ref"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="jompay-reason" className="block font-medium">
                  Failure or void reason
                </label>
                <Input
                  id="jompay-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            </div>
          )}
          <ul className="divide-y divide-border border-t border-border">
            {bills.map((bill, index) => {
              const [
                billerCode,
                reference1,
                reference2,
                ,
                failEmail1,
                failEmail2,
                billerName,
              ] = rows[index];
              return (
                <li
                  key={bill.id}
                  className="gap-x-6 py-4 lg:flex lg:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{billerName}</p>
                      <p className="ref mt-0.5 text-xs text-muted-foreground">
                        Biller {billerCode} · Ref {reference1}
                        {reference2 && ` · Ref 2 ${reference2}`}
                      </p>
                      <p className="ref mt-0.5 text-xs text-muted-foreground">
                        {bill.line_order}. {bill.payment_description}
                      </p>
                      {(failEmail1 || failEmail2) && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Failure email:{" "}
                          {[failEmail1, failEmail2].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </div>
                    <div className="max-w-[45%] shrink-0 text-right">
                      <p className="mb-1.5 whitespace-nowrap font-semibold tabular-nums">
                        {formatCurrency(bill.amount)}
                      </p>
                      <TransferStatusBadge status={bill.status} />
                      {bill.failure_reason && (
                        <p className="mt-1 text-xs text-destructive">
                          {bill.failure_reason}
                        </p>
                      )}
                    </div>
                  </div>
                  {isOpen(bill.status) && (
                    <div className="mt-3 flex shrink-0 gap-2 max-sm:[&>button]:flex-1 lg:mt-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy || !reference.trim()}
                        onClick={() =>
                          void run(() =>
                            financeClient.reconcileBatchInstruction({
                              instruction_id: bill.id,
                              outcome: "PAID",
                              bank_reference: reference,
                            }),
                          )
                        }
                      >
                        Confirm Processed
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        disabled={busy || !reason.trim()}
                        onClick={() =>
                          void run(() =>
                            financeClient.reconcileBatchInstruction({
                              instruction_id: bill.id,
                              outcome: "FAILED",
                              failure_reason: reason,
                            }),
                          )
                        }
                      >
                        Mark failed
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-6">
          <BatchFileDetails
            rows={[
              ["Format", "Alliance Bank B1 template (.xlsx)"],
              [
                "File check code",
                batch.exported_file_hash_sha256 || "Made on first download",
              ],
              ["Contents check code", batch.content_digest_sha256],
            ]}
          />
          {canVoid && (
            <div>
              <Button
                variant="ghost"
                className="-ml-4 text-destructive"
                disabled={busy || !reason.trim()}
                onClick={() =>
                  void run(() =>
                    financeClient.voidReimbursementBatch({
                      batch_id: batch.id,
                      void_reason: reason,
                    }),
                  )
                }
              >
                Void batch
              </Button>
              <p className="text-xs text-muted-foreground">
                If the bank already has this file, cancel it there first.
              </p>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
