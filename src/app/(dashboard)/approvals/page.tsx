"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchField } from "@/components/finance/SearchField";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";
import { MobileClaimList } from "@/components/claims/MobileClaimList";
import { canUserApproveClaim } from "@/lib/auth/permissions";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, workspaceStore } from "@/lib/domains";
import { Claim } from "@/lib/types/database";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";
import { calculateTotalAmount } from "@/lib/utils/calculations";

export default function ApprovalsInboxPage() {
  const { user } = useAuth();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"pending" | "history" | "team">(
    "pending",
  );

  useEffect(() => {
    if (!user) return;
    setClaims(claimsClient.getClaims(user));
    return workspaceStore.subscribeDomains(
      ["claims", "master-data", "iam"],
      () => {
        setClaims(claimsClient.getClaims(user));
      },
    );
  }, [user]);

  const pendingApprovals = claims.filter((c) => canUserApproveClaim(user, c));

  const reviewedHistory = claims.filter((c) =>
    (c.approval_actions || []).some(
      (a) => a.actor_id === user?.id && a.action !== "SUBMIT",
    ),
  );

  const displayedList = (
    activeTab === "pending"
      ? pendingApprovals
      : activeTab === "team"
        ? claims.filter(
            (c) =>
              c.ministry?.team_lead_ids?.includes(user?.id || "") &&
              c.status !== "DRAFT",
          )
        : reviewedHistory
  ).filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.claim_number && c.claim_number.toLowerCase().includes(q)) ||
      (c.claimant_name && c.claimant_name.toLowerCase().includes(q)) ||
      (c.claimant?.full_name &&
        c.claimant.full_name.toLowerCase().includes(q)) ||
      (c.submitted_by?.full_name &&
        c.submitted_by.full_name.toLowerCase().includes(q)) ||
      c.purpose.toLowerCase().includes(q) ||
      (c.ministry?.name && c.ministry.name.toLowerCase().includes(q))
    );
  });

  const totalPendingAmount = calculateTotalAmount(
    pendingApprovals.map((c) => ({ amount: c.total_amount })),
  );

  return (
    <AppLayout>
      <div className="claim-page space-y-6">
        <PageHeader
          title="To approve"
          detail={
            pendingApprovals.length > 0 &&
            `${formatCurrency(totalPendingAmount)} waiting`
          }
        />

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div
            role="group"
            aria-label="Approval views"
            className="segmented w-full md:max-w-md"
          >
            <button
              type="button"
              aria-pressed={activeTab === "pending"}
              onClick={() => setActiveTab("pending")}
            >
              Waiting ({pendingApprovals.length})
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "team"}
              onClick={() => setActiveTab("team")}
            >
              Team claims
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "history"}
              onClick={() => setActiveTab("history")}
            >
              Reviewed ({reviewedHistory.length})
            </button>
          </div>
          <SearchField
            label="Search approval claims"
            value={search}
            onChange={setSearch}
            className="md:w-56"
          />
        </div>

        {displayedList.length === 0 ? (
          <EmptyState
            title={
              search.trim()
                ? "No matching claims"
                : activeTab === "pending"
                  ? "Nothing to approve"
                  : activeTab === "team"
                    ? "No team claims yet"
                    : "Nothing reviewed yet"
            }
          />
        ) : (
          <>
            <MobileClaimList
              claims={displayedList}
              baseHref="/approvals"
              showPayee
            />
            <table className="data-table hidden table-fixed xl:table">
              <thead>
                <tr>
                  <th scope="col">Claim</th>
                  <th scope="col" className="w-[23%]">
                    Pay to
                  </th>
                  <th scope="col" className="w-[11%]">
                    Submitted
                  </th>
                  <th scope="col" className="w-[13%]">
                    Status
                  </th>
                  <th scope="col" className="w-[14%] text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedList.map((c) => {
                  const payee = c.claimant_name || c.claimant?.full_name;
                  const submitter = c.submitted_by?.full_name;
                  return (
                    <tr key={c.id}>
                      <td>
                        <Link
                          href={`/approvals/${c.id}`}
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
                        {payee || "-"}
                        {submitter && submitter !== payee && (
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            Submitted by {submitter}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-muted-foreground">
                        {formatDate(c.submitted_at, "d MMM")}
                      </td>
                      <td>
                        <ClaimStatusBadge status={c.status} />
                      </td>
                      <td className="text-right font-semibold tabular-nums">
                        {formatCurrency(c.total_amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </AppLayout>
  );
}
