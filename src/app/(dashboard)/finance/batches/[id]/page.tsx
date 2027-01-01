"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { JompayBatchDetail } from "@/components/finance/JompayBatchDetail";
import {
  BatchFacts,
  BatchFileDetails,
  BatchStatusBadge,
  TransferStatusBadge,
} from "@/components/finance/BatchParts";
import { SearchField } from "@/components/finance/SearchField";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/context";
import { financeClient, workspaceStore } from "@/lib/domains";
import type {
  ReimbursementBatch,
  ReimbursementBatchInstruction,
} from "@/lib/types/database";
import { maskBankAccountNumber } from "@/lib/constants/banks";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";
import { showToast } from "@/lib/utils/toast";

export default function FinanceBatchDetailPage() {
  const params = useParams<{ id: string }>();
  const batchId = params?.id || "";
  const { user, hasRole, isLoading } = useAuth();
  const isFinanceOrAdmin = hasRole("FINANCE_OFFICER") || hasRole("SYSTEM_ADMIN");
  const isAuditor = hasRole("AUDITOR");
  const canView = isFinanceOrAdmin || isAuditor;

  const [batch, setBatch] = useState<ReimbursementBatch | null>(null);
  const [batchLoading, setBatchLoading] = useState(true);
  const [batchLoadError, setBatchLoadError] = useState("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [bankUploadRef, setBankUploadRef] = useState("");
  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  const [reconcileTarget, setReconcileTarget] = useState<{
    instruction: ReimbursementBatchInstruction;
    outcome: "PAID" | "FAILED";
  } | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [failureReason, setFailureReason] = useState("");
  const [confirmCompletionOpen, setConfirmCompletionOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [instructionSearch, setInstructionSearch] = useState("");

  useEffect(() => {
    if (!user || !batchId || !canView) return;
    let active = true;
    const sync = () => {
      if (active) setBatch(financeClient.getReimbursementBatchById(batchId));
    };
    setBatchLoading(true);
    setBatchLoadError("");
    sync();
    const unsubscribe = workspaceStore.subscribeDomains(
      ["finance", "claims", "iam"],
      sync,
    );
    void workspaceStore
      .refreshDomain("/api/v1/finance")
      .then(sync)
      .catch((error) => {
        if (active)
          setBatchLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load batch details.",
          );
      })
      .finally(() => {
        if (active) setBatchLoading(false);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [user, batchId, canView]);

  const handleDownloadXls = async () => {
    if (!batch) return;
    window.location.assign(`/api/v1/finance/batches/${batch.id}/export`);
    setTimeout(() => {
      void workspaceStore.refreshDomain("/api/v1/finance");
    }, 1500);
  };

  const handleRecordBankUpload = async () => {
    if (!batch) return;
    setBusy(true);
    setActionError("");
    try {
      await financeClient.recordBatchBankUpload({
        batch_id: batch.id,
        bank_upload_reference: bankUploadRef.trim() || undefined,
      });
      setUploadModalOpen(false);
      setBankUploadRef("");
      showToast.success(
        batch.batch_number,
        "Upload recorded"
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to record the upload."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReconcileInstruction = async () => {
    if (!reconcileTarget) return;
    setBusy(true);
    setActionError("");
    try {
      await financeClient.reconcileBatchInstruction({
        instruction_id: reconcileTarget.instruction.id,
        outcome: reconcileTarget.outcome,
        bank_reference:
          reconcileTarget.outcome === "PAID" ? bankReference.trim() : undefined,
        payment_date:
          reconcileTarget.outcome === "PAID" ? paymentDate : undefined,
        failure_reason:
          reconcileTarget.outcome === "FAILED"
            ? failureReason.trim()
            : undefined,
      });
      setReconcileTarget(null);
      setBankReference("");
      setFailureReason("");
      showToast.success(
        reconcileTarget.outcome === "PAID"
          ? `${reconcileTarget.instruction.beneficiary_name} marked as paid.`
          : `${reconcileTarget.instruction.beneficiary_name} marked as failed.`,
        "Transfer updated"
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update the transfer."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVoidBatch = async () => {
    if (!batch) return;
    setBusy(true);
    setActionError("");
    try {
      await financeClient.voidReimbursementBatch({
        batch_id: batch.id,
        void_reason: voidReason.trim(),
      });
      setVoidModalOpen(false);
      setVoidReason("");
      showToast.info(
        `${batch.batch_number} voided. Its claims can be paid again.`,
        "Batch voided"
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to void the batch."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMarkWholeBatchProcessed = async () => {
    if (!batch || busy) return;
    setBusy(true);
    setActionError("");
    try {
      await financeClient.disburseReimbursementBatch({
        batch_id: batch.id,
        bank_reference: bankReference.trim(),
        payment_date: paymentDate,
      });
      await Promise.all([
        workspaceStore.refreshDomain("/api/v1/finance"),
        workspaceStore.refreshDomain("/api/v1/claims"),
      ]);
      showToast.success(
        `${batch.batch_number} marked as paid.`,
        "Payment confirmed"
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to confirm the payment."
      );
    } finally {
      setBusy(false);
    }
  };

  const back = { href: "/finance/batches", label: "Batches" };

  if (!isLoading && !canView)
    return (
      <AppLayout>
        <div role="alert">
          <EmptyState title="Finance access required" />
        </div>
      </AppLayout>
    );
  if (!batch)
    return (
      <AppLayout>
        {batchLoading ? (
          <p role="status" className="py-24 text-center text-muted-foreground">
            Loading batch
          </p>
        ) : (
          <div className="space-y-6">
            <PageHeader title="Batch not found" back={back} />
            {batchLoadError && (
              <Alert variant="destructive">{batchLoadError}</Alert>
            )}
          </div>
        )}
      </AppLayout>
    );

  const hasPaidRows = (batch.instructions || []).some(
    (inst) => inst.status === "PAID"
  );

  const filteredInstructions = (batch.instructions || []).filter((inst) => {
    if (!instructionSearch.trim()) return true;
    const q = instructionSearch.toLowerCase();
    return (
      inst.payment_description.toLowerCase().includes(q) ||
      inst.beneficiary_name.toLowerCase().includes(q) ||
      inst.beneficiary_bank_name.toLowerCase().includes(q) ||
      inst.beneficiary_account_number.toLowerCase().includes(q) ||
      inst.claims?.some((ic) => ic.claim?.claim_number?.toLowerCase().includes(q))
    );
  });

  if (batch.payment_method === "JOMPAY") return <JompayBatchDetail batch={batch} />;

  const canRecordUpload =
    isFinanceOrAdmin && ["FINALIZED", "EXPORTED"].includes(batch.status);
  const canConfirmPayment =
    isFinanceOrAdmin &&
    !["SETTLED", "VOIDED", "REJECTED"].includes(batch.status);
  const canVoid =
    isFinanceOrAdmin &&
    !["SETTLED", "VOIDED"].includes(batch.status) &&
    !hasPaidRows;
  const canReconcile = (inst: ReimbursementBatchInstruction) =>
    isFinanceOrAdmin &&
    !["PAID", "FAILED", "VOIDED"].includes(inst.status) &&
    batch.status !== "VOIDED";
  const showActions = filteredInstructions.some(canReconcile);
  const showResult =
    showActions ||
    filteredInstructions.some((i) => i.bank_reference || i.failure_reason);

  // One main action at a time: download, then record the upload, then confirm.
  const mainAction = !isFinanceOrAdmin
    ? null
    : batch.status === "FINALIZED"
      ? "download"
      : batch.status === "EXPORTED"
        ? "upload"
        : canConfirmPayment
          ? "confirm"
          : null;
  const actionProps = (action: string) =>
    action === mainAction
      ? {
          variant: "default" as const,
          className: "max-sm:-order-1 max-sm:basis-full sm:order-last",
        }
      : { variant: "secondary" as const, className: "max-sm:flex-1" };

  const openReconcile = (
    instruction: ReimbursementBatchInstruction,
    outcome: "PAID" | "FAILED",
  ) => {
    setActionError("");
    if (outcome === "PAID") setBankReference("");
    else setFailureReason("");
    setReconcileTarget({ instruction, outcome });
  };
  const renderReconcileActions = (inst: ReimbursementBatchInstruction) => (
    <>
      <Button
        size="sm"
        variant="secondary"
        aria-label={`Confirm paid, ${inst.beneficiary_name}`}
        onClick={() => openReconcile(inst, "PAID")}
      >
        Confirm paid
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Mark failed, ${inst.beneficiary_name}`}
        className="text-destructive"
        onClick={() => openReconcile(inst, "FAILED")}
      >
        Mark failed
      </Button>
    </>
  );
  const renderOutcome = (inst: ReimbursementBatchInstruction) => (
    <>
      {inst.bank_reference && (
        <p className="ref mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {inst.bank_reference}
        </p>
      )}
      {inst.failure_reason && (
        <p className="mt-1 text-xs text-destructive [overflow-wrap:anywhere]">
          {inst.failure_reason}
        </p>
      )}
    </>
  );

  const dialogOpen =
    uploadModalOpen ||
    voidModalOpen ||
    confirmCompletionOpen ||
    !!reconcileTarget;
  const dialogError = actionError && (
    <Alert variant="destructive" className="mt-4">
      {actionError}
    </Alert>
  );

  return (
    <AppLayout>
      <div className="space-y-10 lg:space-y-12">
        <div className="space-y-8">
          <PageHeader
            back={back}
            className="max-sm:[&>div>div+div]:w-full"
            title={
              <span className="whitespace-nowrap slashed-zero">
                {batch.batch_number}
              </span>
            }
            detail={
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <BatchStatusBadge status={batch.status} />
                {formatDate(batch.created_at)} ·{" "}
                {batch.creator?.full_name || "Finance"}
              </span>
            }
          >
            {batch.status !== "VOIDED" && (
              <Button onClick={handleDownloadXls} {...actionProps("download")}>
                Download file
              </Button>
            )}
            {canRecordUpload && (
              <Button
                {...actionProps("upload")}
                onClick={() => {
                  setActionError("");
                  setUploadModalOpen(true);
                }}
              >
                Record upload
              </Button>
            )}
            {canConfirmPayment && (
              <Button
                {...actionProps("confirm")}
                loading={busy}
                onClick={() => {
                  setActionError("");
                  setConfirmCompletionOpen(true);
                }}
              >
                Confirm payment
              </Button>
            )}
          </PageHeader>

          {actionError && !dialogOpen && (
            <Alert variant="destructive">{actionError}</Alert>
          )}

          <BatchFacts batch={batch} transferLabel="Transfers" />
        </div>

        <section aria-labelledby="transfers-title" className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="transfers-title" className="section-title">
                Transfers
              </h2>
              {showActions && (
                <p className="mt-1 text-muted-foreground">
                  Confirm only after the bank has paid.
                </p>
              )}
            </div>
            <SearchField
              label="Search transfers"
              value={instructionSearch}
              onChange={setInstructionSearch}
              className="w-full sm:w-64"
            />
          </div>

          {filteredInstructions.length === 0 ? (
            <EmptyState title="No matching transfers" />
          ) : (
            <>
              <ul className="divide-y divide-border border-t border-border xl:hidden">
                {filteredInstructions.map((inst) => (
                  <li
                    key={inst.id}
                    className="gap-x-6 py-4 md:flex md:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">
                          {inst.beneficiary_name}
                        </p>
                        <p className="ref mt-0.5 text-xs text-muted-foreground">
                          {inst.beneficiary_bank_name ||
                            inst.beneficiary_bank_code}{" "}
                          <span className="whitespace-nowrap">
                            {maskBankAccountNumber(
                              inst.beneficiary_account_number,
                            )}
                          </span>
                        </p>
                        <p className="ref mt-0.5 break-words text-xs text-muted-foreground">
                          {inst.line_order}. {inst.payment_description}
                        </p>
                        {(inst.claims || []).length > 0 && (
                          <div className="flex flex-wrap gap-x-5">
                            {(inst.claims || []).map((ic) => (
                              <Link
                                key={ic.id}
                                href={`/finance/claims/${ic.claim_id}`}
                                className="ref inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded text-xs font-medium text-primary hover:underline"
                              >
                                {ic.claim?.claim_number ||
                                  ic.claim_id.slice(0, 8)}
                                {(inst.claims || []).length > 1 &&
                                  ic.claim?.total_amount != null && (
                                  <span className="font-normal text-muted-foreground">
                                    {formatCurrency(ic.claim.total_amount)}
                                  </span>
                                )}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="max-w-[45%] shrink-0 text-right">
                        <p className="mb-1.5 whitespace-nowrap font-semibold tabular-nums">
                          {formatCurrency(inst.amount)}
                        </p>
                        <TransferStatusBadge status={inst.status} />
                        {renderOutcome(inst)}
                      </div>
                    </div>
                    {canReconcile(inst) && (
                      <div className="mt-3 flex shrink-0 gap-2 max-md:[&>button]:flex-1 md:mt-0">
                        {renderReconcileActions(inst)}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              <table className="data-table hidden table-fixed xl:table">
                <thead>
                  <tr>
                    <th scope="col">Pay to</th>
                    <th scope="col" className="w-[17%]">
                      Bank
                    </th>
                    <th scope="col" className="w-[9.5rem]">
                      Claims
                    </th>
                    <th scope="col" className="w-[6.5rem]">
                      Status
                    </th>
                    <th scope="col" className="w-[8.5rem] text-right">
                      Amount
                    </th>
                    {showResult && (
                      <th scope="col" className="w-[14.25rem]">
                        <span className="sr-only">Result</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredInstructions.map((inst) => (
                    <tr key={inst.id}>
                      <td>
                        <p className="break-words font-semibold">
                          {inst.beneficiary_name}
                        </p>
                        <p className="ref mt-0.5 break-words text-xs text-muted-foreground">
                          {inst.line_order}. {inst.payment_description}
                        </p>
                      </td>
                      <td>
                        <p className="line-clamp-2">
                          {inst.beneficiary_bank_name ||
                            inst.beneficiary_bank_code}
                        </p>
                        <p className="ref mt-0.5 text-xs text-muted-foreground">
                          {maskBankAccountNumber(
                            inst.beneficiary_account_number,
                          )}
                        </p>
                      </td>
                      <td>
                        {(inst.claims || []).map((ic) => (
                          <div key={ic.id} className="text-xs">
                            <Link
                              href={`/finance/claims/${ic.claim_id}`}
                              className="ref inline-block whitespace-nowrap rounded py-0.5 font-medium text-primary hover:underline"
                            >
                              {ic.claim?.claim_number ||
                                ic.claim_id.slice(0, 8)}
                            </Link>
                            {(inst.claims || []).length > 1 &&
                              ic.claim?.total_amount != null && (
                                <span className="block whitespace-nowrap tabular-nums text-muted-foreground">
                                  {formatCurrency(ic.claim.total_amount)}
                                </span>
                              )}
                          </div>
                        ))}
                      </td>
                      <td>
                        <TransferStatusBadge status={inst.status} />
                      </td>
                      <td className="text-right font-semibold tabular-nums">
                        {formatCurrency(inst.amount)}
                      </td>
                      {showResult && (
                        <td className="text-right">
                          {canReconcile(inst) ? (
                            <div className="table-actions -mr-3">
                              {renderReconcileActions(inst)}
                            </div>
                          ) : (
                            <div className="whitespace-normal">
                              {renderOutcome(inst)}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        <div className="space-y-6">
          <BatchFileDetails
            rows={[
              ["Format", `Alliance Bank .xls, ${batch.template_version}`],
              [
                "Downloaded",
                batch.exported_at
                  ? formatDate(batch.exported_at)
                  : "Not downloaded yet",
              ],
              [
                "File check code",
                batch.exported_file_hash_sha256 || "Made on first download",
              ],
            ]}
          />
          {canVoid && (
            <Button
              variant="ghost"
              className="-ml-4 text-destructive"
              onClick={() => {
                setActionError("");
                setVoidModalOpen(true);
              }}
            >
              Void batch
            </Button>
          )}
        </div>

        {/* Record bank upload */}
        <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
          <DialogHeader>
            <DialogTitle>Record upload</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="upload-reference" className="block font-medium">
              Bank reference{" "}
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Input
              id="upload-reference"
              className="ref"
              value={bankUploadRef}
              onChange={(e) => setBankUploadRef(e.target.value)}
            />
          </div>
          {dialogError}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUploadModalOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button onClick={handleRecordBankUpload} loading={busy}>
              Save upload
            </Button>
          </DialogFooter>
        </Dialog>

        {/* Confirm or fail one transfer */}
        <Dialog
          open={!!reconcileTarget}
          onOpenChange={(open) => !open && setReconcileTarget(null)}
        >
          {reconcileTarget && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {reconcileTarget.outcome === "PAID"
                    ? "Confirm paid"
                    : "Transfer failed"}
                </DialogTitle>
              </DialogHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="break-words font-semibold">
                    {reconcileTarget.instruction.beneficiary_name}
                  </p>
                  <p className="ref text-xs text-muted-foreground">
                    {reconcileTarget.instruction.beneficiary_bank_name}{" "}
                    {maskBankAccountNumber(
                      reconcileTarget.instruction.beneficiary_account_number,
                    )}
                  </p>
                  <p className="ref break-words text-xs text-muted-foreground">
                    {reconcileTarget.instruction.beneficiary_bank_code} ·{" "}
                    {reconcileTarget.instruction.payment_description}
                  </p>
                </div>
                <p className="whitespace-nowrap font-semibold tabular-nums">
                  {formatCurrency(reconcileTarget.instruction.amount)}
                </p>
              </div>
              <div className="mt-5 space-y-4">
                {reconcileTarget.outcome === "PAID" ? (
                  <>
                    <div className="space-y-2">
                      <label
                        htmlFor="transfer-reference"
                        className="block font-medium"
                      >
                        Bank reference
                      </label>
                      <Input
                        id="transfer-reference"
                        className="ref"
                        value={bankReference}
                        onChange={(e) => setBankReference(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        htmlFor="transfer-date"
                        className="block font-medium"
                      >
                        Payment date
                      </label>
                      <Input
                        id="transfer-date"
                        type="date"
                        value={paymentDate}
                        onChange={(e) => setPaymentDate(e.target.value)}
                        required
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label
                        htmlFor="failure-reason"
                        className="block font-medium"
                      >
                        Reason
                      </label>
                      <Input
                        id="failure-reason"
                        value={failureReason}
                        onChange={(e) => setFailureReason(e.target.value)}
                        required
                      />
                    </div>
                    <p className="text-muted-foreground">
                      {reconcileTarget.instruction.claim_count === 1
                        ? "Its claim goes"
                        : `Its ${reconcileTarget.instruction.claim_count} claims go`}{" "}
                      back to be paid again.
                    </p>
                  </>
                )}
              </div>
              {dialogError}
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setReconcileTarget(null)}
                  disabled={busy}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleReconcileInstruction}
                  loading={busy}
                  variant={
                    reconcileTarget.outcome === "PAID"
                      ? "default"
                      : "destructive"
                  }
                >
                  {reconcileTarget.outcome === "PAID"
                    ? "Confirm paid"
                    : "Mark failed"}
                </Button>
              </DialogFooter>
            </>
          )}
        </Dialog>

        {/* Void the batch */}
        <Dialog open={voidModalOpen} onOpenChange={setVoidModalOpen}>
          <DialogHeader>
            <DialogTitle>Void {batch.batch_number}?</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            If the bank already has this file, cancel it there first. This
            can&apos;t be undone.
          </p>
          <div className="mt-5 space-y-2">
            <label htmlFor="void-reason" className="block font-medium">
              Reason
            </label>
            <Input
              id="void-reason"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              required
            />
          </div>
          {dialogError}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setVoidModalOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              onClick={handleVoidBatch}
              loading={busy}
              variant="destructive"
            >
              Void batch
            </Button>
          </DialogFooter>
        </Dialog>

        {/* Confirm every waiting transfer */}
        <Dialog
          open={confirmCompletionOpen}
          onOpenChange={setConfirmCompletionOpen}
        >
          <DialogHeader>
            <DialogTitle>Confirm payment</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Every waiting transfer will be marked as paid.
          </p>
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <label htmlFor="batch-reference" className="block font-medium">
                Bank reference
              </label>
              <Input
                id="batch-reference"
                className="ref"
                value={bankReference}
                onChange={(e) => setBankReference(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="batch-date" className="block font-medium">
                Payment date
              </label>
              <Input
                id="batch-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmCompletionOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={busy || !bankReference.trim() || !paymentDate}
              loading={busy}
              onClick={async () => {
                await handleMarkWholeBatchProcessed();
                setConfirmCompletionOpen(false);
              }}
            >
              Confirm payment
            </Button>
          </DialogFooter>
        </Dialog>
      </div>
    </AppLayout>
  );
}
