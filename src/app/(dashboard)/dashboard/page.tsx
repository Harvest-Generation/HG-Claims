"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { ClaimLink } from "@/components/claims/ClaimLink";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";
import { TeamBudgets } from "@/components/dashboard/TeamBudgets";
import { EmptyState } from "@/components/ui/empty-state";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, masterDataClient, workspaceStore } from "@/lib/domains";
import { Claim, Ministry } from "@/lib/types/database";
import { claimStatusGroup, formatCurrency } from "@/lib/utils/formatters";

export default function DashboardPage() {
  const { user, canCreateClaim, hasRole } = useAuth();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [ministries, setMinistries] = useState<Ministry[]>(
    masterDataClient.getMinistries(),
  );
  const isFinance = hasRole("FINANCE_OFFICER") || hasRole("SYSTEM_ADMIN");
  const isTeamLead = hasRole("TEAM_LEAD");

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      setClaims(claimsClient.getClaims(user));
      setMinistries(masterDataClient.getMinistries());
    };
    sync();
    return workspaceStore.subscribeDomains(
      ["claims", "master-data", "iam"],
      sync,
    );
  }, [user]);

  const { outstanding, recent } = useMemo(() => {
    const mine = claims.filter(
      (c) => (c.submitted_by_user_id || c.claimant_id) === user?.id,
    );
    return {
      outstanding: mine.filter((c) => claimStatusGroup(c.status) === "fix"),
      recent: mine
        .filter((c) => claimStatusGroup(c.status) !== "fix")
        .slice(0, 6),
    };
  }, [claims, user?.id]);

  const toApprove = isFinance
    ? claims.filter((c) => c.status === "PENDING_FINANCE_REVIEW").length
    : 0;
  const toPay = isFinance
    ? claims.filter((c) => c.status === "APPROVED_FOR_PAYMENT").length
    : 0;

  const budgetTeams = useMemo(() => {
    if (isFinance)
      return ministries.filter(
        (m) => m.is_active && (m.budgets?.length || m.team_lead_ids?.length),
      );
    return isTeamLead
      ? ministries.filter(
          (m) => m.is_active && m.team_lead_ids?.includes(user?.id || ""),
        )
      : [];
  }, [ministries, isFinance, isTeamLead, user?.id]);

  const hasOutstanding = outstanding.length > 0;

  return (
    <AppLayout>
      <div className="space-y-10 lg:space-y-14">
        {hasOutstanding ? (
          <section aria-labelledby="outstanding">
            <PageHeader title={<span id="outstanding">Outstanding claims</span>} />
            <ul className="mt-2 divide-y divide-border lg:mt-4">
              {outstanding.map((claim) => (
                <li
                  key={claim.id}
                  className="flex items-center gap-4 py-3.5 lg:gap-8 lg:py-5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/claims/${claim.id}`}
                      className="line-clamp-2 font-semibold hover:underline"
                    >
                      {claim.purpose || "Claim"}
                    </Link>
                    {claim.clarification_reason && (
                      <p className="hang-quote -ml-2 mt-0.5 line-clamp-3 pl-2 text-muted-foreground lg:text-foreground">
                        &ldquo;{claim.clarification_reason}&rdquo;
                      </p>
                    )}
                    <p className="mt-0.5 font-semibold tabular-nums lg:hidden">
                      {formatCurrency(claim.total_amount)}
                    </p>
                    <p className="ref mt-0.5 hidden text-xs text-muted-foreground lg:block">
                      {claim.claim_number}
                    </p>
                  </div>
                  <p className="hidden font-semibold tabular-nums lg:block">
                    {formatCurrency(claim.total_amount)}
                  </p>
                  <ClaimLink
                    href={`/claims/${claim.id}/edit`}
                    variant="soft"
                    className="min-h-12 min-w-[4.5rem] lg:min-h-11"
                    aria-label={`Fix ${claim.purpose || claim.claim_number}`}
                  >
                    Fix
                  </ClaimLink>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <PageHeader title="Recent claims" />
        )}

        {(toApprove > 0 || toPay > 0) && (
          <section aria-labelledby="finance-queue">
            <h2 id="finance-queue" className="section-title mb-1">
              Finance
            </h2>
            {toApprove > 0 && (
              <QueueLink href="/approvals" label="To approve" count={toApprove} />
            )}
            {toPay > 0 && (
              <QueueLink href="/finance/claims" label="To pay" count={toPay} />
            )}
          </section>
        )}

        <section aria-label="Recent claims">
          {hasOutstanding && recent.length > 0 && (
            <h2 className="section-title mb-1">Recent claims</h2>
          )}
          {recent.length > 0 ? (
            <>
              <ul>
                {recent.map((claim) => (
                  <li key={claim.id}>
                    <Link
                      href={`/claims/${claim.id}`}
                      className="row-link grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_7.5rem] sm:gap-x-8"
                    >
                      <span className="truncate font-medium">
                        {claim.purpose || "No details yet"}
                      </span>
                      <span className="row-start-2 sm:row-start-auto">
                        <ClaimStatusBadge status={claim.status} />
                      </span>
                      <span className="whitespace-nowrap text-right font-semibold tabular-nums">
                        {formatCurrency(claim.total_amount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/claims"
                className="mt-2 inline-flex min-h-11 items-center gap-1 rounded font-semibold text-primary hover:underline"
              >
                See all
                <ChevronRight aria-hidden="true" className="size-[1.125rem]" />
              </Link>
            </>
          ) : (
            !hasOutstanding && (
              <EmptyState title="No claims yet">
                {canCreateClaim() && (
                  <ClaimLink href="/claims/new" variant="default">
                    Submit Claim
                  </ClaimLink>
                )}
              </EmptyState>
            )
          )}
        </section>

        {budgetTeams.length > 0 && (
          <TeamBudgets
            teams={budgetTeams}
            claims={claims}
            canManage={isFinance}
          />
        )}
      </div>
    </AppLayout>
  );
}

function QueueLink({
  href,
  label,
  count,
}: {
  href: string;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className="row-link flex min-h-[3.25rem] items-center gap-3 font-medium"
    >
      {label}
      <span className="ml-auto font-semibold tabular-nums text-primary">
        {count}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-[1.125rem] text-muted-foreground"
      />
    </Link>
  );
}
