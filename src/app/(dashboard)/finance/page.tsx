"use client";

import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Figures } from "@/components/finance/Figures";
import { ReportsTabs } from "@/components/finance/ReportsTabs";
import { TeamSpend } from "@/components/finance/TeamSpend";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, financeClient, workspaceStore } from "@/lib/domains";
import { Claim } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/formatters";
import { generateClaimsCsv, downloadCsv } from "@/lib/utils/export-csv";

export default function FinanceDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [claims, setClaims] = useState<Claim[]>([]);

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      setStats(financeClient.getFinanceStats());
      setClaims(claimsClient.getClaims(user));
    };
    sync();
    return workspaceStore.subscribeDomains(["claims", "master-data", "iam"], sync);
  }, [user]);

  const handleExport = () => {
    const csv = generateClaimsCsv(claims);
    downloadCsv(`finance_claims_summary_${new Date().toISOString().split("T")[0]}.csv`, csv);
  };

  return (
    <AppLayout>
      <div className="claim-page space-y-6">
        <PageHeader title="Reports">
          <Button variant="secondary" onClick={handleExport}>
            Export CSV
          </Button>
        </PageHeader>
        <ReportsTabs active="overview" />
        <div className="space-y-10 pt-2">
          <Figures
            items={[
              {
                label: "To review",
                value: stats?.awaitingReview || 0,
                href: "/finance/claims?status=PENDING_FINANCE_REVIEW",
              },
              {
                label: "To pay",
                value: stats?.awaitingPayment || 0,
                href: "/finance/claims?status=APPROVED_FOR_PAYMENT",
              },
              { label: "Paid claims", value: stats?.paidCount || 0 },
              {
                label: "Total paid",
                value: formatCurrency(stats?.totalPaidAmount || 0),
              },
            ]}
          />
          <TeamSpend data={stats?.byMinistry || []} />
        </div>
      </div>
    </AppLayout>
  );
}
