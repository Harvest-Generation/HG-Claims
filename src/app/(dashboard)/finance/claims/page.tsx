"use client";

import { Select } from "@/components/ui/select";
import React, {
  useState,
  useEffect,
  Suspense,
  useMemo,
  useDeferredValue,
  useRef,
} from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";
import { BatchFileDownloadButton } from "@/components/finance/BatchFileDownloadButton";
import { previewJompayClaims } from "@/lib/banking/jompay";
import { BatchList } from "@/components/finance/BatchList";
import { PaymentsTabs } from "@/components/finance/PaymentsTabs";
import { SearchField } from "@/components/finance/SearchField";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { MobileClaimList } from "@/components/claims/MobileClaimList";

const PaymentModal = dynamic(
  () => import("@/components/claims/PaymentModal").then((m) => m.PaymentModal),
  { ssr: false },
);
import { useAuth } from "@/lib/auth/context";
import {
  claimsClient,
  financeClient,
  masterDataClient,
  workspaceStore,
} from "@/lib/domains";
import { Claim, ReimbursementBatch } from "@/lib/types/database";
import { calculateTotalAmount } from "@/lib/utils/calculations";
import { evaluateClaimForReimbursement } from "@/lib/banking/reimbursement-preview";
import { formatCurrency } from "@/lib/utils/formatters";
import { generateClaimsCsv, downloadCsv } from "@/lib/utils/export-csv";
import { showToast } from "@/lib/utils/toast";

/** Older paid claims carry no payment state of their own. */
const paymentState = (claim: Claim) =>
  claim.status === "PAID" ? "PAID" : claim.reimbursement_status;

function FinanceClaimsContent() {
  const { user, canApprove } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isJompay = searchParams.get("method") === "JOMPAY";
  const paymentMethod = isJompay ? "JOMPAY" : "BANK_TRANSFER";
  const batchRequest = useRef({ signature: "", key: "" });
  const [batchError, setBatchError] = useState("");
  const statusParam = searchParams.get("status") || "APPROVED_FOR_PAYMENT";

  const [view, setView] = useState<"claims" | "files">(
    searchParams.get("view") === "files" ? "files" : "claims",
  );
  const [fileStatus, setFileStatus] = useState("active");
  useEffect(() => {
    setView(searchParams.get("view") === "files" ? "files" : "claims");
  }, [searchParams]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [batches, setBatches] = useState<ReimbursementBatch[]>([]);
  const [selectedStatus, setSelectedStatus] = useState(statusParam);
  const [selectedMinistry, setSelectedMinistry] = useState("ALL");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);

  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [paymentClaim, setPaymentClaim] = useState<Claim | null>(null);
  const [loadingAction, setLoadingAction] = useState(false);
  const [generatingXls, setGeneratingXls] = useState(false);
  const [approvingClaimId, setApprovingClaimId] = useState<string | null>(null);

  const ministries = masterDataClient.getMinistries();

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      const nextClaims = claimsClient.getClaims(user);
      setClaims(nextClaims);
      setBatches(financeClient.getReimbursementBatches());
      setSelectedClaimIds((prev) =>
        prev.filter((id) =>
          nextClaims.some(
            (c) =>
              c.id === id &&
              c.status === "APPROVED_FOR_PAYMENT" &&
              !c.active_batch_id,
          ),
        ),
      );
    };
    sync();
    return workspaceStore.subscribeDomains(
      ["claims", "finance", "master-data", "iam"],
      sync,
    );
  }, [user]);

  const batchById = useMemo(() => {
    return new Map(batches.map((b) => [b.id, b]));
  }, [batches]);

  const filtered = useMemo(() => {
    return claims.filter((c) => {
      if ((c.payee_payment_method || "BANK_TRANSFER") !== paymentMethod)
        return false;
      if (selectedStatus !== "ALL" && c.status !== selectedStatus) return false;
      if (selectedMinistry !== "ALL" && c.ministry_id !== selectedMinistry)
        return false;
      if (deferredSearch.trim()) {
        const q = deferredSearch.toLowerCase();
        return (
          (c.claim_number && c.claim_number.toLowerCase().includes(q)) ||
          (c.claimant_name && c.claimant_name.toLowerCase().includes(q)) ||
          (c.claimant?.full_name &&
            c.claimant.full_name.toLowerCase().includes(q)) ||
          (c.submitted_by?.full_name &&
            c.submitted_by.full_name.toLowerCase().includes(q)) ||
          c.purpose.toLowerCase().includes(q) ||
          (c.payment?.payment_reference &&
            c.payment.payment_reference.toLowerCase().includes(q)) ||
          (c.payment?.notes && c.payment.notes.toLowerCase().includes(q)) ||
          (c.disbursement_voucher &&
            c.disbursement_voucher.toLowerCase().includes(q)) ||
          (c.batch_number && c.batch_number.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [claims, selectedStatus, selectedMinistry, deferredSearch, paymentMethod]);

  useEffect(() => {
    setPage(1);
  }, [selectedStatus, selectedMinistry, deferredSearch]);

  useEffect(() => {
    setSelectedClaimIds([]);
    setPage(1);
    setBatchError("");
  }, [paymentMethod]);

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleClaims = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );

  const selectableApprovedIds = useMemo(() => {
    return filtered
      .filter(
        (c) =>
          c.status === "APPROVED_FOR_PAYMENT" &&
          !c.active_batch_id &&
          !c.payment &&
          (isJompay
            ? previewJompayClaims([c])[0].eligible
            : evaluateClaimForReimbursement(c).eligible),
      )
      .map((c) => c.id);
  }, [filtered, isJompay]);

  const selectedReadyIds = selectableApprovedIds.filter((id) =>
    selectedClaimIds.includes(id),
  );
  const selectedTotal = calculateTotalAmount(
    filtered
      .filter((claim) => selectedReadyIds.includes(claim.id))
      .map((claim) => ({ amount: claim.total_amount })),
  );

  const allApprovedSelected =
    selectableApprovedIds.length > 0 &&
    selectableApprovedIds.every((id) => selectedClaimIds.includes(id));

  const handleToggleSelectAllApproved = () => {
    if (allApprovedSelected) {
      setSelectedClaimIds((prev) =>
        prev.filter((id) => !selectableApprovedIds.includes(id)),
      );
    } else {
      setSelectedClaimIds((prev) =>
        Array.from(new Set([...prev, ...selectableApprovedIds])),
      );
    }
  };

  const handleToggleClaimSelection = (claimId: string) => {
    setSelectedClaimIds((prev) =>
      prev.includes(claimId)
        ? prev.filter((id) => id !== claimId)
        : [...prev, claimId],
    );
  };

  const handleQuickApprove = async (claim: Claim) => {
    if (!user || !canApprove(claim) || approvingClaimId) return;
    try {
      setApprovingClaimId(claim.id);
      await financeClient.approveStep(claim.id, user, "Approved by Finance.");
      await workspaceStore.refreshDomain("/api/v1/claims");
      showToast.success(`${claim.claim_number} approved.`, "Claim Approved");
    } catch (err: any) {
      showToast.error(
        err?.message || "Failed to approve claim.",
        "Approval Error",
      );
    } finally {
      setApprovingClaimId(null);
    }
  };

  const handleGenerateXlsForSelected = async (claimIdsToBatch?: string[]) => {
    if (generatingXls) return;
    const ids = (claimIdsToBatch || selectedClaimIds).filter((id) =>
      selectableApprovedIds.includes(id),
    );
    if (ids.length === 0) {
      showToast.error(
        "Select at least one approved claim that is ready for a batch.",
        "No Claims Selected",
      );
      return;
    }

    setGeneratingXls(true);
    setBatchError("");
    const signature = `${paymentMethod}:${[...ids].sort().join(",")}`;
    if (batchRequest.current.signature !== signature)
      batchRequest.current = { signature, key: crypto.randomUUID() };
    try {
      const created = await workspaceStore.dispatchDomainCommand(
        "/api/v1/finance",
        isJompay ? "finalize_jompay_batch" : "finalize_reimbursement_batch",
        {
          claim_ids: ids,
          request_key: batchRequest.current.key,
          notes: isJompay
            ? "Alliance Bank JomPAY B1 batch"
            : "Alliance Bank bulk transfer batch",
        },
        { skipRefresh: true },
      );
      setSelectedClaimIds([]);
      batchRequest.current = { signature: "", key: "" };
      await Promise.allSettled([
        workspaceStore.refreshDomain("/api/v1/finance"),
        workspaceStore.refreshDomain("/api/v1/claims"),
      ]);
      showToast.success(
        "Batch created. Download the bank file from the batch page.",
        "Batch Created",
      );
      router.push(`/finance/batches/${created.id}`);
    } catch (err) {
      setBatchError(
        err instanceof Error ? err.message : "Unable to create the batch.",
      );
    } finally {
      setGeneratingXls(false);
    }
  };

  const handleMarkBatchProcessed = async (batch: ReimbursementBatch) => {
    window.location.assign(`/finance/batches/${batch.id}`);
  };

  const handleExport = () => {
    const csv = generateClaimsCsv(filtered);
    downloadCsv(
      `finance_vouchers_${new Date().toISOString().split("T")[0]}.csv`,
      csv,
    );
  };

  const handlePaymentConfirm = async (paymentData: any) => {
    if (!user || !paymentClaim) return;
    try {
      setLoadingAction(true);
      await financeClient.recordPayment({
        ...paymentData,
        claim_id: paymentClaim.id,
        processor: user,
      });
      setPaymentClaim(null);
      await workspaceStore.refreshDomain("/api/v1/claims");
    } catch (err: any) {
      alert(err.message || "Failed to record payment");
    } finally {
      setLoadingAction(false);
    }
  };

  const isFiles = view === "files";
  const visibleBatches = batches.filter((batch) => {
    if ((batch.payment_method || "BANK_TRANSFER") !== paymentMethod)
      return false;
    const matchesStatus =
      fileStatus === "processed"
        ? batch.status === "SETTLED"
        : fileStatus === "all"
          ? true
          : !["SETTLED", "VOIDED", "REJECTED"].includes(batch.status);
    if (!matchesStatus) return false;
    if (deferredSearch.trim()) {
      const q = deferredSearch.toLowerCase();
      const matchesBatchNumber = batch.batch_number.toLowerCase().includes(q);
      const matchesInstruction = batch.instructions?.some(
        (inst) =>
          inst.payment_description.toLowerCase().includes(q) ||
          inst.beneficiary_name.toLowerCase().includes(q) ||
          inst.claims?.some((ic) =>
            ic.claim?.claim_number?.toLowerCase().includes(q),
          ),
      );
      return matchesBatchNumber || Boolean(matchesInstruction);
    }
    return true;
  });

  return (
    <div className="claim-page space-y-6">
      <PageHeader title="Payments">
        {!isFiles && (
          <Button variant="secondary" onClick={handleExport}>
            Export CSV
          </Button>
        )}
      </PageHeader>

      <PaymentsTabs
        active={isFiles ? "batches" : "claims"}
        method={paymentMethod}
      />

      {isFiles ? (
        <section aria-labelledby="payments-heading" className="space-y-4">
          <h2 id="payments-heading" className="sr-only">
            {isJompay ? "JomPAY" : "Bank Transfer"} batches
          </h2>
          <div className="flex gap-2">
            <SearchField
              id="bank-file-search"
              label="Search batches"
              value={search}
              onChange={setSearch}
              className="flex-1 sm:max-w-72"
            />
            <Select
              id="bank-file-status"
              aria-label="Batch status"
              value={fileStatus}
              onValueChange={(nextValue) => setFileStatus(nextValue)}
              className="w-[9.5rem] shrink-0"
            >
              <option value="active">Not paid yet</option>
              <option value="processed">Paid</option>
              <option value="all">All batches</option>
            </Select>
          </div>
          {visibleBatches.length === 0 ? (
            <EmptyState title="No matching batches" />
          ) : (
            <BatchList
              batches={visibleBatches}
              onConfirm={handleMarkBatchProcessed}
              renderDownload={(batch) => (
                <BatchFileDownloadButton batch={batch} />
              )}
            />
          )}
        </section>
      ) : (
        <section aria-labelledby="payments-heading" className="space-y-4">
          <h2 id="payments-heading" className="sr-only">
            {isJompay ? "JomPAY bills" : "Bank Transfer claims"}
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,18rem)_11rem_11rem]">
            <SearchField
              id="finance-search"
              label="Search payments"
              value={search}
              onChange={setSearch}
              className="max-sm:col-span-2"
            />
            <Select
              id="finance-status"
              aria-label="Status"
              value={selectedStatus}
              onValueChange={(nextValue) => setSelectedStatus(nextValue)}
              className="w-full"
            >
              <option value="ALL">All statuses</option>
              <option value="PENDING_FINANCE_REVIEW">To review</option>
              <option value="APPROVED_FOR_PAYMENT">To pay</option>
              <option value="PAID">Paid</option>
            </Select>
            <Select
              id="finance-ministry"
              aria-label="Team"
              value={selectedMinistry}
              onValueChange={(nextValue) => setSelectedMinistry(nextValue)}
              className="w-full"
            >
              <option value="ALL">All teams</option>
              {ministries.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>

          {selectableApprovedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 max-sm:[&>button]:flex-auto max-sm:[&>button]:px-3">
              <Button
                type="button"
                variant="secondary"
                onClick={handleToggleSelectAllApproved}
              >
                {allApprovedSelected
                  ? "Clear all"
                  : `Select all (${selectableApprovedIds.length})`}
              </Button>
              <Button
                type="button"
                loading={generatingXls}
                disabled={generatingXls || selectedReadyIds.length === 0}
                onClick={() => handleGenerateXlsForSelected()}
              >
                Create {isJompay ? "JomPAY" : "Bank Transfer"} batch
                {selectedReadyIds.length > 0
                  ? ` (${selectedReadyIds.length})`
                  : ""}
              </Button>
              {selectedReadyIds.length > 0 && (
                <p
                  role="status"
                  className="text-sm font-semibold tabular-nums max-sm:w-full sm:ml-2"
                >
                  {formatCurrency(selectedTotal)}
                </p>
              )}
            </div>
          )}

          {batchError && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {batchError}
            </p>
          )}

          {filtered.length === 0 ? (
            <EmptyState title="No matching claims" />
          ) : (
            <>
              <MobileClaimList
                claims={visibleClaims.map((claim) => ({
                  ...claim,
                  reimbursement_status: paymentState(claim),
                }))}
                baseHref="/finance/claims"
                showPayee
                showFinanceInfo
                selectedIds={selectedClaimIds}
                selectableIds={selectableApprovedIds}
                onSelect={handleToggleClaimSelection}
              />
              <table className="data-table hidden table-fixed xl:table">
                <thead>
                  <tr>
                    <th scope="col" className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all ready claims"
                        checked={allApprovedSelected}
                        disabled={selectableApprovedIds.length === 0}
                        onChange={handleToggleSelectAllApproved}
                        className="block size-5 rounded accent-primary"
                      />
                    </th>
                    <th scope="col">Claim</th>
                    <th scope="col" className="w-[19%]">
                      Pay to
                    </th>
                    <th scope="col" className="w-[19%]">
                      Status
                    </th>
                    <th scope="col" className="w-[13%] text-right">
                      Amount
                    </th>
                    <th scope="col" className="w-[8.75rem]">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleClaims.map((c) => {
                    const isEligibleForXls =
                      c.status === "APPROVED_FOR_PAYMENT" &&
                      !c.active_batch_id &&
                      !c.payment &&
                      (isJompay
                        ? previewJompayClaims([c])[0].eligible
                        : evaluateClaimForReimbursement(c).eligible);
                    const isSelected = selectedClaimIds.includes(c.id);
                    const linkedBatch = c.active_batch_id
                      ? batchById.get(c.active_batch_id)
                      : null;

                    return (
                      <tr key={c.id}>
                        <td>
                          {c.status === "APPROVED_FOR_PAYMENT" &&
                          !c.active_batch_id ? (
                            <input
                              type="checkbox"
                              aria-label={`Select ${c.claim_number || "claim"} for bank batch`}
                              checked={isSelected}
                              disabled={!isEligibleForXls}
                              onChange={() => handleToggleClaimSelection(c.id)}
                              title={
                                isEligibleForXls
                                  ? undefined
                                  : "Payment details are incomplete"
                              }
                              className="block size-5 rounded accent-primary"
                            />
                          ) : null}
                        </td>
                        <td>
                          <Link
                            href={`/finance/claims/${c.id}`}
                            className="block truncate rounded font-semibold hover:text-primary hover:underline"
                          >
                            {c.purpose || "No details yet"}
                          </Link>
                          <span className="ref mt-0.5 block truncate text-xs text-muted-foreground">
                            {[c.claim_number, c.ministry?.name]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </td>
                        <td>
                          {c.claimant_name || c.claimant?.full_name || "-"}
                          {c.disbursement_voucher && (
                            <span className="ref mt-0.5 block text-xs text-muted-foreground">
                              {c.disbursement_voucher}
                              {c.disbursement_line_order
                                ? ` · Row ${c.disbursement_line_order}`
                                : ""}
                            </span>
                          )}
                        </td>
                        <td>
                          <ClaimStatusBadge
                            status={c.status}
                            reimbursementStatus={paymentState(c)}
                          />
                          {linkedBatch && linkedBatch.status !== "SETTLED" && (
                            <Link
                              href={`/finance/batches/${linkedBatch.id}`}
                              className="ref mt-1 block w-fit whitespace-nowrap rounded text-xs text-muted-foreground underline underline-offset-2 hover:text-primary"
                            >
                              {linkedBatch.batch_number}
                            </Link>
                          )}
                        </td>
                        <td className="text-right font-semibold tabular-nums">
                          {formatCurrency(c.total_amount)}
                        </td>
                        <td className="text-right">
                          {c.status === "PENDING_FINANCE_REVIEW" &&
                            canApprove(c) && (
                              <Button
                                variant="secondary"
                                loading={approvingClaimId === c.id}
                                disabled={approvingClaimId === c.id}
                                onClick={() => handleQuickApprove(c)}
                              >
                                Approve
                              </Button>
                            )}
                          {isEligibleForXls && (
                            <Button
                              variant="secondary"
                              disabled={generatingXls}
                              onClick={() =>
                                handleGenerateXlsForSelected([c.id])
                              }
                            >
                              Create batch
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}

          {pageCount > 1 && (
            <nav
              aria-label="Payments pages"
              className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
            >
              <span>
                Page {currentPage} of {pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </section>
      )}

      {paymentClaim && (
        <PaymentModal
          open={!!paymentClaim}
          claim={paymentClaim}
          onConfirm={handlePaymentConfirm}
          onCancel={() => setPaymentClaim(null)}
          loading={loadingAction}
        />
      )}
    </div>
  );
}

export default function FinanceClaimsPage() {
  return (
    <AppLayout>
      <Suspense
        fallback={
          <p className="py-16 text-center text-sm text-muted-foreground">
            Loading
          </p>
        }
      >
        <FinanceClaimsContent />
      </Suspense>
    </AppLayout>
  );
}
