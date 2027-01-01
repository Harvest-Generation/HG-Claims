import React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Claim } from "@/lib/types/database";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";
import { ClaimStatusBadge } from "./ClaimStatusBadge";
import { Button } from "@/components/ui/button";

interface MobileClaimListProps {
  claims: Claim[];
  baseHref?: string;
  /** Finance and reviewers: who is paid, how, and where the payment is. */
  showPayee?: boolean;
  showFinanceInfo?: boolean;
  onDelete?: (claim: Claim) => void;
  selectedIds?: string[];
  selectableIds?: string[];
  onSelect?: (claimId: string) => void;
}

/** Claims as a list, for widths where a table would not fit. */
export function MobileClaimList({
  claims,
  baseHref = "/claims",
  showPayee = false,
  showFinanceInfo = false,
  onDelete,
  selectedIds = [],
  selectableIds = [],
  onSelect,
}: MobileClaimListProps) {
  if (!claims.length) return null;

  return (
    <ul className="divide-y divide-border xl:hidden">
      {claims.map((claim) => {
        const name = claim.claim_number || "draft claim";
        const selectable = onSelect && selectableIds.includes(claim.id);
        const deletable =
          onDelete &&
          !claim.recurring_schedule_id &&
          (claim.status === "DRAFT" || claim.status === "CANCELLED");
        const facts = [
          showPayee && (claim.claimant_name || claim.claimant?.full_name),
          showFinanceInfo &&
            claim.payee_payment_method === "JOMPAY" &&
            "JomPAY",
          claim.claim_number,
          formatDate(
            claim.claim_date || claim.submitted_at || claim.created_at,
            "d MMM",
          ),
        ].filter(Boolean);
        return (
          <li key={claim.id} className="flex items-start gap-1">
            {selectable && (
              <label className="-ml-3 flex size-11 shrink-0 cursor-pointer items-center justify-center self-center">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(claim.id)}
                  onChange={() => onSelect(claim.id)}
                  aria-label={`Select ${claim.claim_number || "claim"} for ${
                    claim.payee_payment_method === "JOMPAY"
                      ? "JomPAY"
                      : "Bank Transfer"
                  } batch`}
                  className="size-5 rounded accent-primary"
                />
              </label>
            )}
            <Link
              href={`${baseHref}/${claim.id}`}
              className="row-link block min-w-0 flex-1 space-y-1.5 py-3.5"
            >
              <span className="flex items-start justify-between gap-4 font-semibold">
                <span className="line-clamp-2 min-w-0 break-words">
                  {claim.purpose || "No details yet"}
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">
                  {formatCurrency(claim.total_amount)}
                </span>
              </span>
              <span className="ref block text-xs text-muted-foreground">
                {facts.map((fact, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && " · "}
                    <span className="inline-block max-w-full">{fact}</span>
                  </React.Fragment>
                ))}
              </span>
              <ClaimStatusBadge
                status={claim.status}
                reimbursementStatus={
                  showFinanceInfo ? claim.reimbursement_status : undefined
                }
              />
            </Link>
            {deletable && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onDelete(claim)}
                className="mt-1.5 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={`Delete ${name}`}
              >
                <Trash2 className="size-5" />
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
