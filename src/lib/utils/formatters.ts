import { format, parseISO } from "date-fns";
import { ClaimStatus } from "@/lib/types/database";

export function formatCurrency(amount: number | string | null | undefined, currency = "RM"): string {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return `${currency} 0.00`;
  }
  const numericVal = typeof amount === "string" ? parseFloat(amount) : amount;
  return `${currency} ${numericVal.toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateString: string | null | undefined, formatPattern = "dd MMM yyyy"): string {
  if (!dateString) return "-";
  try {
    const d = parseISO(dateString);
    if (isNaN(d.getTime())) return dateString;
    return format(d, formatPattern);
  } catch {
    return dateString || "-";
  }
}

export function formatDateTime(dateString: string | null | undefined): string {
  return formatDate(dateString, "dd MMM yyyy, h:mm a");
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/** The four labels people see, plus drafts, which have not been sent. */
export type ClaimStatusGroup =
  | "draft"
  | "submitted"
  | "fix"
  | "approved"
  | "rejected";

const GROUP_BY_STATUS: Record<ClaimStatus, ClaimStatusGroup> = {
  DRAFT: "draft",
  CANCELLED: "draft",
  SUBMITTED: "submitted",
  PENDING_MINISTRY_APPROVAL: "submitted",
  PENDING_FINANCE_REVIEW: "submitted",
  PENDING_FINAL_APPROVAL: "submitted",
  RETURNED_FOR_CLARIFICATION: "fix",
  APPROVED: "approved",
  APPROVED_FOR_PAYMENT: "approved",
  PAID: "approved",
  REJECTED: "rejected",
};

export function claimStatusGroup(status: ClaimStatus): ClaimStatusGroup {
  return GROUP_BY_STATUS[status] ?? "submitted";
}

const GROUP_DISPLAY: Record<
  ClaimStatusGroup,
  { label: string; classes: string }
> = {
  draft: { label: "Draft", classes: "bg-zinc-100 text-zinc-600" },
  submitted: { label: "Submitted", classes: "bg-blue-100 text-blue-700" },
  fix: { label: "Needs a fix", classes: "bg-rose-100 text-rose-700" },
  approved: { label: "Approved", classes: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "Rejected", classes: "bg-zinc-200 text-zinc-700" },
};

export function claimStatusDisplay(status: ClaimStatus) {
  const display = GROUP_DISPLAY[claimStatusGroup(status)];
  return status === "CANCELLED" ? { ...display, label: "Cancelled" } : display;
}

/** Labels used in CSV exports, where paid claims must stay distinguishable. */
export const STATUS_MAP: Record<ClaimStatus, { label: string }> = {
  DRAFT: { label: "Draft" },
  SUBMITTED: { label: "Submitted" },
  PENDING_MINISTRY_APPROVAL: { label: "Submitted" },
  PENDING_FINANCE_REVIEW: { label: "Submitted" },
  PENDING_FINAL_APPROVAL: { label: "Submitted" },
  RETURNED_FOR_CLARIFICATION: { label: "Returned" },
  REJECTED: { label: "Rejected" },
  APPROVED: { label: "Approved" },
  APPROVED_FOR_PAYMENT: { label: "Approved" },
  PAID: { label: "Processed" },
  CANCELLED: { label: "Cancelled" },
};
