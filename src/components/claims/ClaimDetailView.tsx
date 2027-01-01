"use client";

import { formatRole } from "@/lib/auth/roles";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ChevronLeft, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ClaimStatusBadge } from "./ClaimStatusBadge";
import { ClaimLink } from "./ClaimLink";
import { ClaimTimeline } from "./ClaimTimeline";
import { ClaimComments } from "./ClaimComments";

const ReturnClarificationModal = dynamic(
  () =>
    import("./ReturnClarificationModal").then(
      (m) => m.ReturnClarificationModal,
    ),
  { ssr: false },
);
const RejectModal = dynamic(
  () => import("./RejectModal").then((m) => m.RejectModal),
  { ssr: false },
);
const PaymentModal = dynamic(
  () => import("./PaymentModal").then((m) => m.PaymentModal),
  { ssr: false },
);
const AdminCorrectionModal = dynamic(
  () => import("./AdminCorrectionModal").then((m) => m.AdminCorrectionModal),
  { ssr: false },
);
const ReceiptViewerModal = dynamic(
  () => import("./ReceiptViewerModal").then((m) => m.ReceiptViewerModal),
  { ssr: false },
);

import { useAuth } from "@/lib/auth/context";
import {
  iamClient,
  claimsClient,
  financeClient,
  workspaceStore,
} from "@/lib/domains";
import { Claim, ClaimAttachment } from "@/lib/types/database";
import { showToast } from "@/lib/utils/toast";

import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from "@/lib/utils/formatters";

interface ClaimDetailViewProps {
  claim: Claim;
}

export function ClaimDetailView({ claim: initialClaim }: ClaimDetailViewProps) {
  const router = useRouter();
  const { user, canApprove, canEdit, canPay, canVerify, hasRole } = useAuth();
  const [claim, setClaim] = useState<Claim>(initialClaim);
  useEffect(() => {
    setClaim(initialClaim);
  }, [initialClaim]);
  useEffect(
    () =>
      workspaceStore.subscribeDomains(["claims", "master-data", "iam"], () => {
        const latest = claimsClient.getClaimById(initialClaim.id);
        if (latest) setClaim(latest);
      }),
    [initialClaim.id],
  );
  const [activeTab, setActiveTab] = useState<
    "details" | "workflow" | "comments" | "audit"
  >("details");

  // Modals
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [previewAttachment, setPreviewAttachment] =
    useState<ClaimAttachment | null>(null);

  const [loadingAction, setLoadingAction] = useState(false);

  const handleDeleteClaim = async () => {
    if (!user) return;
    try {
      setLoadingAction(true);
      await claimsClient.deleteClaim(claim.id);
      showToast.success("Claim has been deleted.", "Claim Deleted");
      router.push("/claims");
    } catch (err: any) {
      showToast.error(err.message || "Failed to delete claim", "Delete Error");
      setLoadingAction(false);
    }
  };

  const handleApprove = async () => {
    if (!user || !canApprove(claim) || loadingAction) return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.approveStep(
        claim.id,
        user,
        "Approved in accordance with ministry guidelines.",
      );
      setClaim(updated);
      showToast.success("Review approval recorded.", "Claim Approved");
    } catch (err: any) {
      showToast.error(
        err.message || "Failed to approve claim",
        "Approval Error",
      );
    } finally {
      setLoadingAction(false);
    }
  };

  const handleReturnConfirm = async (reason: string) => {
    if (!user) return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.returnForClarification(
        claim.id,
        user,
        reason,
      );
      setClaim(updated);
      setShowReturnModal(false);
      showToast.info(
        "Claim returned to submitter for clarification.",
        "Claim Returned",
      );
    } catch (err: any) {
      showToast.error(err.message || "Failed to return claim", "Return Error");
    } finally {
      setLoadingAction(false);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!user) return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.rejectClaim(claim.id, user, reason);
      setClaim(updated);
      setShowRejectModal(false);
      showToast.warning("Claim has been marked as rejected.", "Claim Rejected");
    } catch (err: any) {
      showToast.error(
        err.message || "Failed to reject claim",
        "Rejection Error",
      );
    } finally {
      setLoadingAction(false);
    }
  };

  const handleVerifyFinance = async () => {
    if (
      !user ||
      !canVerify(claim) ||
      claim.finance_review?.receipts_verified ||
      loadingAction
    )
      return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.verifyClaim(
        claim.id,
        user,
        "All receipts verified.",
      );
      setClaim(updated);
      showToast.success("Finance verification recorded.", "Finance Verified");
    } catch (err: any) {
      showToast.error(
        err.message || "Failed to verify claim",
        "Verification Error",
      );
    } finally {
      setLoadingAction(false);
    }
  };

  const handlePaymentConfirm = async (paymentData: any) => {
    if (!user || !canPay(claim) || loadingAction) return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.recordPayment({
        ...paymentData,
        claim_id: claim.id,
        processor: user,
      });
      setClaim(updated);
      setShowPaymentModal(false);
      showToast.success(
        `Payment recorded successfully (Ref: ${paymentData.payment_reference})`,
        "Payment Recorded",
      );
    } catch (err: any) {
      showToast.error(
        err.message || "Failed to record payment",
        "Payment Error",
      );
    } finally {
      setLoadingAction(false);
    }
  };

  const handleCorrectionConfirm = async (data: any) => {
    if (!user) return;
    try {
      setLoadingAction(true);
      const updated = await financeClient.correctClaimMetadata({
        ...data,
        claim_id: claim.id,
        actor: user,
      });
      setClaim(updated);
      setShowCorrectionModal(false);
      showToast.success(
        "Changes have been made to administrative fields.",
        "Claim Updated",
      );
    } catch (err: any) {
      showToast.error(
        err.message || "Failed to save correction",
        "Update Error",
      );
    } finally {
      setLoadingAction(false);
    }
  };

  const handleAddComment = async (
    content: string,
    visibility: "PUBLIC_WORKFLOW" | "FINANCE_INTERNAL",
  ) => {
    try {
      if (!user) return;
      const updated = await claimsClient.addComment(
        claim.id,
        user,
        content,
        visibility,
      );
      setClaim(updated);
      showToast.success(
        visibility === "FINANCE_INTERNAL"
          ? "Internal finance note added."
          : "Comment posted successfully.",
        "Comment Added",
      );
    } catch (error) {
      showToast.error(
        error instanceof Error ? error.message : "Unable to save comment.",
        "Comment Error",
      );
    }
  };

  const submitterId = claim.submitted_by_user_id || claim.claimant_id;
  const isSubmitter = submitterId === user?.id;
  const isFinanceUser = hasRole("FINANCE_OFFICER") || hasRole("SYSTEM_ADMIN");
  const isSystemAdmin = hasRole("SYSTEM_ADMIN");
  const isApproverUser = canApprove(claim);
  const isEditable = canEdit(claim);

  const claimantName =
    claim.claimant_name || claim.claimant?.full_name || "Unknown Claimant";
  const submitterName =
    claim.submitted_by?.full_name || claim.claimant?.full_name || "Claimant";

  const expenses = claim.expenses || [];
  const attachments = claim.attachments || [];
  const expenseIds = new Set(expenses.map((e) => e.id));
  const otherAttachments = attachments.filter(
    (a) => !a.expense_id || !expenseIds.has(a.expense_id),
  );
  const showReview =
    isApproverUser ||
    (isFinanceUser &&
      (canPay(claim) ||
        (canVerify(claim) && !claim.finance_review?.receipts_verified) ||
        (claim.status === "APPROVED_FOR_PAYMENT" &&
          !claim.active_batch_id &&
          !claim.payment)));
  const canDeleteClaim =
    !claim.recurring_schedule_id &&
    (claim.status === "DRAFT" || claim.status === "CANCELLED") &&
    (isSubmitter || hasRole("SYSTEM_ADMIN"));
  const needsFix = claim.status === "RETURNED_FOR_CLARIFICATION";
  const tabs = [
    { id: "details", label: "Details" },
    { id: "workflow", label: "Timeline" },
    { id: "comments", label: `Comments (${claim.comments?.length || 0})` },
    ...(isSystemAdmin ? [{ id: "audit", label: "Audit" }] : []),
  ] as { id: typeof activeTab; label: string }[];

  const receiptLink = (att: ClaimAttachment) => (
    <button
      type="button"
      key={att.id}
      aria-label={`View ${att.original_filename}`}
      onClick={() => setPreviewAttachment(att)}
      className="-ml-2 inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium text-primary hover:underline"
    >
      <Paperclip aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 truncate">{att.original_filename}</span>
    </button>
  );

  return (
    <div className="claim-page space-y-8 lg:space-y-10">
      <section aria-label="Claim summary">
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.back()}
          aria-label="Back to claims"
          className="-ml-2.5 -mt-2 mb-1 gap-1 px-2 font-medium text-muted-foreground"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          Back
        </Button>
        <div className="flex flex-col gap-x-10 gap-y-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="page-title break-words">
              {claim.purpose || claim.claim_number || "Draft claim"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="ref">{claim.claim_number || "Draft"}</span>
              {" · "}
              {formatDate(claim.submitted_at || claim.created_at)}
            </p>
          </div>
          <p className="shrink-0 font-heading text-[length:var(--text-title)] font-semibold leading-tight tracking-tight tabular-nums">
            {formatCurrency(claim.total_amount)}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <ClaimStatusBadge
            status={claim.status}
            reimbursementStatus={
              isFinanceUser && !claim.payment
                ? claim.reimbursement_status
                : undefined
            }
          />
          {claim.status === "PAID" && claim.payment?.payment_date && (
            <span className="text-sm text-muted-foreground">
              Paid {formatDate(claim.payment.payment_date, "d MMM")}
            </span>
          )}
        </div>

        {needsFix && (
          <p className="mt-5 rounded-xl bg-rose-100 px-5 py-4 text-rose-900">
            <span className="hang-quote block">
              &ldquo;
              {claim.clarification_reason ||
                "More information or receipts are needed."}
              &rdquo;
            </span>
          </p>
        )}

        {(isEditable ||
          isSubmitter ||
          isFinanceUser ||
          canDeleteClaim) && (
          <div
            className="mt-5 flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Claim actions"
          >
            {isEditable && (
              <ClaimLink
                href={`/claims/${claim.id}/edit`}
                variant="default"
                className="max-sm:w-full"
              >
                {needsFix ? "Fix & Resubmit" : "Edit Draft"}
              </ClaimLink>
            )}
            {(isSubmitter || isFinanceUser) && (
              <Button
                variant="secondary"
                disabled={loadingAction}
                onClick={async () => {
                  setLoadingAction(true);
                  try {
                    const duplicate = await claimsClient.duplicateClaim(
                      claim.id,
                      crypto.randomUUID(),
                    );
                    router.push(`/claims/${duplicate.id}/edit`);
                  } catch (error) {
                    showToast.error(
                      error instanceof Error
                        ? error.message
                        : "Unable to duplicate claim.",
                    );
                  } finally {
                    setLoadingAction(false);
                  }
                }}
              >
                Duplicate Claim
              </Button>
            )}
            {isFinanceUser && claim.status !== "DRAFT" && (
              <Button
                variant="secondary"
                onClick={() => setShowCorrectionModal(true)}
                disabled={loadingAction}
              >
                Edit classifications
              </Button>
            )}
            {canDeleteClaim && (
              <Button
                variant="ghost"
                onClick={() => setShowDeleteModal(true)}
                disabled={loadingAction}
                className="text-destructive hover:bg-red-50"
              >
                Delete {claim.status === "DRAFT" ? "Draft" : "Claim"}
              </Button>
            )}
          </div>
        )}
      </section>

      {isFinanceUser &&
        claim.payee_payment_method !== "JOMPAY" &&
        claim.payee_verification_required && (
          <Alert
            variant="warning"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="font-medium">
              Bank details are new or changed. Check them before paying.
            </p>
            <Button
              variant="outline"
              disabled={loadingAction}
              onClick={async () => {
                setLoadingAction(true);
                try {
                  await workspaceStore.dispatchDomainCommand(
                    "/api/v1/finance",
                    "verify_claim_payment",
                    { claim_id: claim.id, version: claim.version },
                  );
                  await claimsClient.fetchClaimDetail(claim.id, {
                    force: true,
                  });
                } catch (error) {
                  showToast.error(
                    error instanceof Error
                      ? error.message
                      : "Unable to verify.",
                  );
                } finally {
                  setLoadingAction(false);
                }
              }}
            >
              Confirm details verified
            </Button>
          </Alert>
        )}

      {showReview && (
        <section
          aria-label="Review actions"
          className="rounded-2xl bg-background p-5 max-lg:bg-zinc-50"
        >
          <h2 className="section-title">
            {isApproverUser ? "Review claim" : "Payment"}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2 max-sm:[&>button]:flex-auto">
            {isApproverUser && (
              <>
                <Button
                  onClick={handleApprove}
                  loading={loadingAction}
                  disabled={loadingAction}
                  className="max-sm:basis-full"
                >
                  Approve Claim
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowReturnModal(true)}
                  disabled={loadingAction}
                >
                  Return
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowRejectModal(true)}
                  disabled={loadingAction}
                  className="text-destructive"
                >
                  Reject
                </Button>
              </>
            )}
            {isFinanceUser && (
              <>
                {canPay(claim) && (
                  <Button
                    onClick={() => setShowPaymentModal(true)}
                    disabled={loadingAction}
                  >
                    Record Payment
                  </Button>
                )}
                {canVerify(claim) &&
                  !claim.finance_review?.receipts_verified && (
                    <Button
                      variant="outline"
                      onClick={handleVerifyFinance}
                      loading={loadingAction}
                      disabled={loadingAction}
                    >
                      Verify Receipts
                    </Button>
                  )}
                {claim.status === "APPROVED_FOR_PAYMENT" &&
                  !claim.active_batch_id &&
                  !claim.payment && (
                    <Button
                      variant="outline"
                      disabled={loadingAction}
                      onClick={() => setShowReturnModal(true)}
                    >
                      Return for correction
                    </Button>
                  )}
              </>
            )}
          </div>
        </section>
      )}

      <div className="claim-tabs" role="group" aria-label="Claim sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "details" && (
        <div className="grid gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-labelledby="claim-expenses">
            <h2 id="claim-expenses" className="section-title">
              {expenses.length === 1 ? "Expense" : "Expenses"}
            </h2>
            <ul className="divide-y divide-border">
              {expenses.map((exp, idx) => {
                const facts = [
                  exp.description && exp.expense_category?.name,
                  exp.beneficiary_type &&
                    (exp.beneficiary_type === "INTERNAL"
                      ? "Internal"
                      : "External"),
                  exp.vendor,
                  formatDate(exp.expense_date),
                ].filter(Boolean);
                return (
                  <li key={exp.id || idx} className="py-4">
                    <div className="flex items-start justify-between gap-6">
                      <p className="min-w-0 font-semibold">
                        {exp.description ||
                          exp.expense_category?.name ||
                          "Expense"}
                      </p>
                      <p className="shrink-0 whitespace-nowrap font-semibold tabular-nums">
                        {formatCurrency(exp.amount)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {facts.join(" · ")}
                    </p>
                    {exp.invoice_number && (
                      <p className="ref text-xs text-muted-foreground">
                        Receipt {exp.invoice_number}
                      </p>
                    )}
                    {exp.notes && <p className="mt-1">{exp.notes}</p>}
                    {attachments
                      .filter((a) => exp.id && a.expense_id === exp.id)
                      .map(receiptLink)}
                  </li>
                );
              })}
            </ul>
            {otherAttachments.length > 0 && (
              <div className="border-t border-border pt-4">
                <h3 className="text-sm font-semibold">Receipts</h3>
                <div className="flex flex-col items-start">
                  {otherAttachments.map(receiptLink)}
                </div>
              </div>
            )}
            {attachments.length === 0 && (
              <p className="border-t border-border pt-4 text-muted-foreground">
                No receipts attached
              </p>
            )}
          </section>

          <section aria-labelledby="claim-facts">
            <h2 id="claim-facts" className="section-title mb-4">
              Payment
            </h2>
            <dl className="space-y-4">
              <Fact label="Pay to">
                <span className="font-semibold">{claimantName}</span>
                {[claim.claimant_email, claim.claimant_phone]
                  .filter(Boolean)
                  .map((line) => (
                    <span key={line} className="block text-muted-foreground">
                      {line}
                    </span>
                  ))}
              </Fact>
              {claim.jompay_details ? (
                <Fact label="JomPAY">
                  {claim.jompay_details.biller_name}
                  <span className="ref block">
                    Biller Code: {claim.jompay_details.biller_code}
                  </span>
                  <span className="ref block">
                    Reference 1: {claim.jompay_details.reference_1}
                  </span>
                  {claim.jompay_details.reference_2 && (
                    <span className="ref block">
                      Reference 2: {claim.jompay_details.reference_2}
                    </span>
                  )}
                </Fact>
              ) : (
                (claim.bank_name || claim.bank_account_number) && (
                  <Fact label="Bank account">
                    {claim.bank_name || "Bank not given"}
                    <span className="ref block">
                      {claim.bank_account_number || "-"}
                    </span>
                  </Fact>
                )
              )}
              {claim.payment && (
                <Fact label="Paid">
                  {formatDate(claim.payment.payment_date)}
                  <span className="ref block text-muted-foreground">
                    {claim.payment.payment_reference}
                  </span>
                </Fact>
              )}
              {claim.batch_number && (
                <Fact label="Payment batch">
                  {claim.active_batch_id && isFinanceUser ? (
                    <Link
                      href={`/finance/batches/${claim.active_batch_id}`}
                      className="ref rounded font-semibold text-primary hover:underline"
                    >
                      {claim.batch_number}
                    </Link>
                  ) : (
                    <span className="ref">{claim.batch_number}</span>
                  )}
                </Fact>
              )}
              {claim.disbursement_voucher && (
                <Fact label="Voucher">
                  <span className="ref">{claim.disbursement_voucher}</span>
                </Fact>
              )}
              {claim.context_name && (
                <Fact
                  label={
                    claim.context_kind === "EVENT" ||
                    claim.context_kind === "MISSION"
                      ? "Event/Outreach"
                      : claim.context_kind
                        ? claim.context_kind.charAt(0) +
                          claim.context_kind.slice(1).toLowerCase()
                        : "Event/Outreach"
                  }
                >
                  <span>{claim.context_name}</span>
                </Fact>
              )}
              <Fact label="Team">{claim.ministry?.name || "Not set"}</Fact>
              {submitterName !== claimantName && (
                <Fact label="Submitted by">{submitterName}</Fact>
              )}
              <Fact label="Claim date">{formatDate(claim.claim_date)}</Fact>
              {claim.internal_reference && (
                <Fact label="Reference code">
                  <span className="ref">{claim.internal_reference}</span>
                </Fact>
              )}
            </dl>
          </section>
        </div>
      )}

      {activeTab === "workflow" && (
        <ClaimTimeline
          steps={claim.workflow_steps || []}
          actions={claim.approval_actions || []}
          claimStatus={claim.status}
        />
      )}

      {activeTab === "comments" && (
        <ClaimComments
          comments={claim.comments || []}
          currentUser={user}
          onAddComment={handleAddComment}
          canAddInternalNote={isFinanceUser}
        />
      )}

      {activeTab === "audit" && isSystemAdmin && (
        <div className="space-y-10">
          <section>
            <h2 className="section-title">Activity</h2>
            <ul className="divide-y divide-border">
              {(claim.approval_actions || []).map((act) => (
                <li key={act.id} className="py-3.5">
                  <p className="font-medium">{readable(act.action)}</p>
                  {act.comment && <p>{act.comment}</p>}
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {act.actor?.full_name || "User"},{" "}
                    {formatRole(act.actor_role)} ·{" "}
                    {formatDateTime(act.created_at)}
                  </p>
                </li>
              ))}
              {!claim.approval_actions?.length && (
                <li className="py-3.5 text-muted-foreground">No activity yet</li>
              )}
            </ul>
          </section>
          {!!claim.classification_changes?.length && (
            <section>
              <h2 className="section-title">Classification changes</h2>
              <ul className="divide-y divide-border">
                {claim.classification_changes.map((change) => (
                  <li key={change.id} className="break-words py-3.5">
                    <p className="font-medium">{readable(change.field)}</p>
                    <p>
                      {plainValue(change.old_value)} →{" "}
                      {plainValue(change.new_value)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {iamClient.getProfileById(change.editor_id)?.full_name ||
                        change.editor_id}{" "}
                      · {formatDateTime(change.created_at)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {showReturnModal && (
        <ReturnClarificationModal
          open={showReturnModal}
          claimNumber={claim.claim_number}
          onConfirm={handleReturnConfirm}
          onCancel={() => setShowReturnModal(false)}
          loading={loadingAction}
        />
      )}

      {showRejectModal && (
        <RejectModal
          open={showRejectModal}
          claimNumber={claim.claim_number}
          onConfirm={handleRejectConfirm}
          onCancel={() => setShowRejectModal(false)}
          loading={loadingAction}
        />
      )}

      {showPaymentModal && (
        <PaymentModal
          open={showPaymentModal}
          claim={claim}
          onConfirm={handlePaymentConfirm}
          onCancel={() => setShowPaymentModal(false)}
          loading={loadingAction}
        />
      )}

      {showCorrectionModal && (
        <AdminCorrectionModal
          open={showCorrectionModal}
          claim={claim}
          onConfirm={handleCorrectionConfirm}
          onCancel={() => setShowCorrectionModal(false)}
          loading={loadingAction}
        />
      )}

      {previewAttachment && (
        <ReceiptViewerModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
        />
      )}

      <Dialog
        open={showDeleteModal}
        onOpenChange={(open) =>
          !open && !loadingAction && setShowDeleteModal(false)
        }
      >
        <DialogHeader>
          <DialogTitle>
            Delete {claim.claim_number || "this draft"}?
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Its expenses and receipts go too. This can&apos;t be undone.
        </p>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setShowDeleteModal(false)}
            disabled={loadingAction}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDeleteClaim}
            loading={loadingAction}
          >
            Delete
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

/** "PENDING_REVIEW" becomes "Pending review". */
function readable(code: string) {
  const text = code.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function plainValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "None";
  return typeof value === "string" ? value : JSON.stringify(value);
}
