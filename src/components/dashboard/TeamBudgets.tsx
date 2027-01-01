import React from "react";
import Link from "next/link";
import { Claim, Ministry } from "@/lib/types/database";
import { cn } from "@/lib/utils/cn";
import { formatCurrency } from "@/lib/utils/formatters";

interface TeamBudgetsProps {
  teams: Ministry[];
  claims: Claim[];
  canManage: boolean;
}

export function TeamBudgets({ teams, claims, canManage }: TeamBudgetsProps) {
  const year = new Date().getFullYear();

  return (
    <section aria-labelledby="team-budgets">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6">
        <h2 id="team-budgets" className="section-title">
          Team annual budgets {year}
        </h2>
        {canManage && (
          <Link
            href="/admin/ministries"
            className="inline-flex min-h-11 items-center rounded font-semibold text-primary hover:underline"
          >
            Edit
          </Link>
        )}
      </div>
      <ul className="grid gap-x-12 gap-y-7 sm:grid-cols-2">
        {teams.map((team) => {
          const budget = Number(
            team.budgets?.find((b) => b.year === year)?.amount ?? 0,
          );
          const spent = claims
            .filter(
              (c) =>
                c.ministry_id === team.id &&
                c.status !== "REJECTED" &&
                c.status !== "CANCELLED" &&
                c.status !== "DRAFT" &&
                c.claim_date &&
                new Date(c.claim_date).getFullYear() === year,
            )
            .reduce((sum, c) => sum + (Number(c.total_amount) || 0), 0);
          const left = budget - spent;
          const used =
            budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
          return (
            <li key={team.id}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 font-medium">{team.name}</span>
                <span
                  className={cn(
                    "shrink-0 text-right text-xs tabular-nums",
                    left < 0
                      ? "font-semibold text-destructive"
                      : "text-muted-foreground",
                  )}
                >
                  {budget <= 0
                    ? "No budget set"
                    : left < 0
                      ? `${formatCurrency(-left)} over`
                      : `${formatCurrency(left)} left`}
                </span>
              </div>
              {budget > 0 && (
                <div
                  aria-hidden="true"
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={cn(
                      "h-full rounded-full",
                      left < 0 ? "bg-destructive" : "bg-emerald-600",
                    )}
                    style={{ width: `${used}%` }}
                  />
                </div>
              )}
              <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">
                {formatCurrency(spent)} spent
                {budget > 0 && ` of ${formatCurrency(budget)}`}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
