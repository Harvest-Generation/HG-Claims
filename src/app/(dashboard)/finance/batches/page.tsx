"use client";

import { Select } from "@/components/ui/select";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { BatchList } from "@/components/finance/BatchList";
import { PaymentsTabs } from "@/components/finance/PaymentsTabs";
import { SearchField } from "@/components/finance/SearchField";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/context";
import { financeClient, masterDataClient, workspaceStore } from "@/lib/domains";
import type { Claim, ReimbursementBatch } from "@/lib/types/database";
import {
  evaluateClaimForReimbursement,
  previewReimbursementSelection,
} from "@/lib/banking/reimbursement-preview";
import { maskBankAccountNumber } from "@/lib/constants/banks";
import { formatCurrency } from "@/lib/utils/formatters";
import { showToast } from "@/lib/utils/toast";

export default function FinanceBatchesPage() {
  const router = useRouter();
  const { user, hasRole } = useAuth();
  const isFinanceOrAdmin = hasRole("FINANCE_OFFICER") || hasRole("SYSTEM_ADMIN");

  const [activeTab, setActiveTab] = useState<"queue" | "batches">("batches");
  const [eligibleClaims, setEligibleClaims] = useState<Claim[]>([]);
  const [batches, setBatches] = useState<ReimbursementBatch[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [initializedSelection, setInitializedSelection] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedMinistry, setSelectedMinistry] = useState("ALL");
  const [expandedInstructionLines, setExpandedInstructionLines] = useState<number[]>([]);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [batchNotes, setBatchNotes] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState("");
  const [batchStatus, setBatchStatus] = useState("all");

  const ministries = masterDataClient.getMinistries();

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      const nextEligible = financeClient.getEligibleClaimsForReimbursement();
      setEligibleClaims(nextEligible);
      setBatches(financeClient.getReimbursementBatches().filter(b => b.payment_method !== "JOMPAY"));

      if (!initializedSelection && nextEligible.length > 0) {
        const defaultIds = nextEligible
          .filter((c) => evaluateClaimForReimbursement(c).eligible)
          .map((c) => c.id);
        setSelectedIds(defaultIds);
        setInitializedSelection(true);
      } else {
        setSelectedIds((prev) =>
          prev.filter((id) => nextEligible.some((c) => c.id === id))
        );
      }
    };
    sync();
    return workspaceStore.subscribeDomains(
      ["claims", "finance", "master-data", "iam"],
      sync
    );
  }, [user, initializedSelection]);

  const filteredClaims = useMemo(() => {
    return eligibleClaims.filter((c) => {
      if (selectedMinistry !== "ALL" && c.ministry_id !== selectedMinistry) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          (c.claim_number && c.claim_number.toLowerCase().includes(q)) ||
          (c.claimant_name && c.claimant_name.toLowerCase().includes(q)) ||
          (c.bank_name && c.bank_name.toLowerCase().includes(q)) ||
          c.purpose.toLowerCase().includes(q) ||
          (c.disbursement_voucher && c.disbursement_voucher.toLowerCase().includes(q)) ||
          (c.batch_number && c.batch_number.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [eligibleClaims, selectedMinistry, search]);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (batchStatus === "processed" && b.status !== "SETTLED") return false;
      if (
        batchStatus === "active" &&
        ["SETTLED", "VOIDED", "REJECTED"].includes(b.status)
      )
        return false;
      if (!q) return true;
      if (b.batch_number.toLowerCase().includes(q)) return true;
      if (b.instructions?.some((i) =>
        i.payment_description.toLowerCase().includes(q) ||
        i.beneficiary_name.toLowerCase().includes(q) ||
        i.claims?.some((ic) => ic.claim?.claim_number?.toLowerCase().includes(q))
      )) return true;
      return false;
    });
  }, [batches, search, batchStatus]);

  const preview = useMemo(() => {
    return previewReimbursementSelection(eligibleClaims, selectedIds);
  }, [eligibleClaims, selectedIds]);

  const evalByClaimId = useMemo(() => {
    return new Map(preview.evaluatedClaims.map((ev) => [ev.claimId, ev]));
  }, [preview.evaluatedClaims]);

  const visibleSelectableIds = useMemo(() => {
    return filteredClaims
      .filter((c) => evalByClaimId.get(c.id)?.eligible)
      .map((c) => c.id);
  }, [filteredClaims, evalByClaimId]);

  const allVisibleSelected =
    visibleSelectableIds.length > 0 &&
    visibleSelectableIds.every((id) => selectedIds.includes(id));

  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visibleSelectableIds.includes(id))
      );
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...visibleSelectableIds]))
      );
    }
  };

  const handleToggleClaim = (claimId: string) => {
    const ev = evalByClaimId.get(claimId);
    if (!ev?.eligible) return;
    setSelectedIds((prev) =>
      prev.includes(claimId)
        ? prev.filter((id) => id !== claimId)
        : [...prev, claimId]
    );
  };

  const toggleExpandLine = (lineOrder: number) => {
    setExpandedInstructionLines((prev) =>
      prev.includes(lineOrder)
        ? prev.filter((l) => l !== lineOrder)
        : [...prev, lineOrder]
    );
  };

  const handleFinalizeBatch = async () => {
    if (preview.selectedEligibleClaims.length === 0) return;
    setFinalizing(true);
    setFinalizeError("");
    try {
      const created = await financeClient.finalizeReimbursementBatch({
        claim_ids: preview.selectedEligibleClaims.map((c) => c.claimId),
        preview_digest: preview.previewDigest,
        mark_exported: false,
        notes: batchNotes.trim() || undefined,
      });
      await Promise.all([
        workspaceStore.refreshDomain("/api/v1/finance"),
        workspaceStore.refreshDomain("/api/v1/claims"),
      ]);
      setConfirmModalOpen(false);
      setBatchNotes("");
      setActiveTab("batches");
      showToast.success(
        `${created.batch_number} is ready. Confirm the payment once the bank has paid.`,
        "Batch Created"
      );
      window.location.assign(`/api/v1/finance/batches/${created.id}/export`);
    } catch (err) {
      setFinalizeError(
        err instanceof Error
          ? err.message
          : "Unable to create the batch. Someone else may have changed one of the claims."
      );
    } finally {
      setFinalizing(false);
    }
  };

  const handleMarkBatchProcessed = async (batch: ReimbursementBatch) => { router.push(`/finance/batches/${batch.id}`); };

  const blockedCount = preview.evaluatedClaims.filter((c) => !c.eligible).length;

  if (!isFinanceOrAdmin) {
    return (
      <AppLayout>
        <div>
          <EmptyState title="Only Finance can open this page" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="claim-page space-y-6">
        <PageHeader title="Payments" />
        <PaymentsTabs active="batches" />

        <div role="group" aria-label="Bank Transfer batches" className="claim-tabs">
          <button
            type="button"
            aria-pressed={activeTab === "batches"}
            onClick={() => setActiveTab("batches")}
          >
            All batches ({batches.length})
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "queue"}
            onClick={() => setActiveTab("queue")}
          >
            New batch ({eligibleClaims.length})
          </button>
        </div>

        {activeTab === "batches" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <SearchField
                label="Search batches"
                value={search}
                onChange={setSearch}
                className="flex-1 sm:max-w-72"
              />
              <Select
                aria-label="Batch status"
                value={batchStatus}
                onValueChange={setBatchStatus}
                className="w-[9.5rem] shrink-0"
              >
                <option value="all">All statuses</option>
                <option value="active">Not paid yet</option>
                <option value="processed">Paid</option>
              </Select>
            </div>

            {filteredBatches.length === 0 ? (
              <EmptyState
                title={batches.length ? "No matching batches" : "No batches yet"}
              />
            ) : (
              <BatchList
                batches={filteredBatches}
                onConfirm={handleMarkBatchProcessed}
                renderDownload={(b) => (
                  <a
                    href={`/api/v1/finance/batches/${b.id}/export`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Download XLS
                  </a>
                )}
              />
            )}
          </div>
        )}

        {activeTab === "queue" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
              <div role="status">
                <p className="font-heading text-[2rem] font-semibold leading-tight tracking-tight tabular-nums">
                  {formatCurrency(preview.totalAmount)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[
                    `${preview.totalSelectedClaims} of ${eligibleClaims.length} claims`,
                    `${preview.totalTransfers} ${preview.totalTransfers === 1 ? "transfer" : "transfers"}`,
                    blockedCount > 0 && `${blockedCount} blocked`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleToggleSelectAllVisible}
                  disabled={visibleSelectableIds.length === 0}
                >
                  {allVisibleSelected
                    ? `Clear all (${visibleSelectableIds.length})`
                    : `Select all (${visibleSelectableIds.length})`}
                </Button>
                <Button
                  type="button"
                  disabled={
                    preview.totalSelectedClaims === 0 ||
                    preview.blockedClaims.length > 0
                  }
                  onClick={() => {
                    setFinalizeError("");
                    setConfirmModalOpen(true);
                  }}
                >
                  Create bank file
                </Button>
              </div>
            </div>

            <div className="flex gap-2">
              <SearchField
                label="Search claims"
                value={search}
                onChange={setSearch}
                className="flex-1 sm:max-w-72"
              />
              <Select
                id="batches-select-1"
                aria-label="Team"
                value={selectedMinistry}
                onValueChange={(nextValue) => setSelectedMinistry(nextValue)}
                className="w-[9.5rem] shrink-0 sm:w-52"
              >
                <option value="ALL">All teams</option>
                {ministries.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>

            {filteredClaims.length === 0 ? (
              <EmptyState title="No claims ready for a batch" />
            ) : (
              <ul className="divide-y divide-border">
                {filteredClaims.map((claim) => {
                  const ev = evalByClaimId.get(claim.id)!;
                  return (
                    <li
                      key={claim.id}
                      onClick={() => ev.eligible && handleToggleClaim(claim.id)}
                      className={`flex items-start gap-1 ${ev.eligible ? "cursor-pointer" : ""}`}
                    >
                      <label
                        onClick={(e) => e.stopPropagation()}
                        className="-ml-3 mt-1.5 flex size-11 shrink-0 cursor-pointer items-center justify-center"
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${claim.claim_number || "claim"}`}
                          checked={selectedIds.includes(claim.id)}
                          disabled={!ev.eligible}
                          onChange={() => handleToggleClaim(claim.id)}
                          className="size-5 rounded accent-primary"
                        />
                      </label>
                      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_7.5rem]">
                        <div className="min-w-0">
                          <Link
                            href={`/finance/claims/${claim.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="line-clamp-2 w-fit break-words rounded font-semibold hover:text-primary hover:underline"
                          >
                            {claim.purpose}
                          </Link>
                          <p className="ref mt-0.5 text-xs text-muted-foreground">
                            {[claim.claim_number, claim.ministry?.name]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <span className="whitespace-nowrap text-right font-semibold tabular-nums lg:order-last">
                          {formatCurrency(claim.total_amount)}
                        </span>
                        <div className="min-w-0 max-lg:col-span-2">
                          <p>{ev.beneficiaryName || claim.claimant_name}</p>
                          <p className="ref mt-0.5 text-xs text-muted-foreground">
                            {ev.bankName || ev.bankCode || "No bank"} ·{" "}
                            <span className="whitespace-nowrap">
                              {ev.maskedAccountNumber}
                            </span>
                          </p>
                        </div>
                        {!ev.eligible && (
                          <div className="col-span-full flex flex-wrap items-center gap-2 pt-1 text-xs text-red-700 lg:order-last">
                            <Badge variant="destructive">Blocked</Badge>
                            {ev.blockers.join(" ")}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {preview.proposedInstructions.length > 0 && (
              <section aria-labelledby="batch-transfers" className="space-y-2 pt-4">
                <h2 id="batch-transfers" className="section-title">
                  Transfers in this batch
                </h2>
                <ul className="divide-y divide-border">
                  {preview.proposedInstructions.map((inst) => {
                    const isExpanded = expandedInstructionLines.includes(
                      inst.lineOrder
                    );
                    return (
                      <li key={inst.lineOrder}>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleExpandLine(inst.lineOrder)}
                          className="row-link grid w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_auto_1.25rem] items-center gap-x-4 py-3.5 text-left sm:w-[calc(100%+2rem)]"
                        >
                          <span className="min-w-0">
                            <span className="block font-semibold">
                              {inst.beneficiaryName}
                            </span>
                            <span className="ref mt-0.5 block text-xs text-muted-foreground">
                              {inst.beneficiaryBankName} ({inst.beneficiaryBankCode}) ·{" "}
                              <span className="whitespace-nowrap">
                                {maskBankAccountNumber(
                                  inst.beneficiaryAccountNumber
                                )}
                              </span>{" "}
                              ·{" "}
                              <span className="whitespace-nowrap">
                                {inst.claimIds.length}{" "}
                                {inst.claimIds.length === 1 ? "claim" : "claims"}
                              </span>
                            </span>
                          </span>
                          <span className="whitespace-nowrap font-semibold tabular-nums">
                            {formatCurrency(inst.amount)}
                          </span>
                          <ChevronDown
                            aria-hidden="true"
                            className={`size-5 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                          />
                        </button>
                        {isExpanded && (
                          <div className="flex flex-wrap items-center gap-x-4 pb-3 text-sm">
                            {inst.claimIds.map((cid, idx) => (
                              <Link
                                key={cid}
                                href={`/finance/claims/${cid}`}
                                className="ref inline-flex min-h-11 items-center whitespace-nowrap rounded font-medium text-primary underline-offset-4 hover:underline"
                              >
                                {inst.claimNumbers[idx] || cid}
                              </Link>
                            ))}
                            <span className="ref text-xs text-muted-foreground">
                              Likely reference {inst.paymentDescription}
                            </span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        )}

        <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
          <DialogHeader>
            <DialogTitle>Create bank file</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div>
              <p className="font-heading text-[2rem] font-semibold leading-tight tracking-tight tabular-nums">
                {formatCurrency(preview.totalAmount)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {preview.totalSelectedClaims}{" "}
                {preview.totalSelectedClaims === 1 ? "claim" : "claims"} ·{" "}
                {preview.totalTransfers}{" "}
                {preview.totalTransfers === 1 ? "transfer" : "transfers"}
              </p>
            </div>
            <p className="text-sm">
              Names and account numbers are locked once the file is created.
              Claims stay unpaid until you confirm the payment.
            </p>
            <div>
              <label
                htmlFor="batch-notes"
                className="mb-1.5 block text-sm font-medium"
              >
                Notes (optional)
              </label>
              <Input
                id="batch-notes"
                value={batchNotes}
                onChange={(e) => setBatchNotes(e.target.value)}
              />
            </div>

            {finalizeError && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {finalizeError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmModalOpen(false)}
                disabled={finalizing}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleFinalizeBatch}
                loading={finalizing}
                loadingText="Creating"
                disabled={finalizing}
              >
                Create and download
              </Button>
            </DialogFooter>
          </div>
        </Dialog>
      </div>
    </AppLayout>
  );
}
