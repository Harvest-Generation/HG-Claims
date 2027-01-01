"use client";

import { Select } from "@/components/ui/select";
import React, { useState, useEffect, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/PageHeader";
import { Figures } from "@/components/finance/Figures";
import { ReportsTabs } from "@/components/finance/ReportsTabs";
import { TeamSpend } from "@/components/finance/TeamSpend";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, masterDataClient, workspaceStore } from "@/lib/domains";
import { Claim } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/formatters";
import { generateClaimsCsv, downloadCsv } from "@/lib/utils/export-csv";

export default function FinancialReportsPage() {
  const { user } = useAuth();
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedMinistry, setSelectedMinistry] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const ministries = masterDataClient.getMinistries();

  useEffect(() => {
    if (!user) return;
    setClaims(claimsClient.getClaims(user));
    return workspaceStore.subscribeDomains(["claims", "master-data", "iam"], () => {
      setClaims(claimsClient.getClaims(user));
    });
  }, [user]);

  const {
    filtered,
    totalClaimed,
    paidClaims,
    totalPaid,
    averageClaim,
    ministryChartData,
  } = useMemo(() => {

    const matching = claims.filter((c) => {
      if (selectedMinistry !== "ALL" && c.ministry_id !== selectedMinistry) return false;
      if (startDate && c.claim_date < startDate) return false;
      if (endDate && c.claim_date > endDate) return false;
      return true;
    });

    let claimedSum = 0;
    let paidSum = 0;
    const paidList: Claim[] = [];
    const ministryDataMap: Record<string, number> = {};

    for (const c of matching) {
      const amt = Number(c.total_amount);
      claimedSum += amt;
      if (c.status === "PAID") {
        paidList.push(c);
        paidSum += amt;
      }
      const mName = c.ministry?.name || "Other";
      ministryDataMap[mName] = (ministryDataMap[mName] || 0) + amt;

    }

    return {
      filtered: matching,
      totalClaimed: claimedSum,
      paidClaims: paidList,
      totalPaid: paidSum,
      averageClaim: matching.length > 0 ? claimedSum / matching.length : 0,
      ministryChartData: Object.entries(ministryDataMap).map(([name, total]) => ({ name, total })),
    };
  }, [claims, selectedMinistry, startDate, endDate]);

  const handleExportCsv = () => {
    const csv = generateClaimsCsv(filtered);
    downloadCsv(`HG_Expense_Report_${new Date().toISOString().split("T")[0]}.csv`, csv);
  };

  return (
    <AppLayout>
      <div className="claim-page space-y-6">
        <PageHeader title="Reports">
          <Button variant="secondary" onClick={handleExportCsv}>
            Export CSV
          </Button>
        </PageHeader>
        <ReportsTabs active="claims" />

        <div className="filter-bar grid grid-cols-2 sm:grid-cols-3">
          <div className="max-sm:col-span-2">
            <label htmlFor="reports-select-1">Team</label>
            <Select
              id="reports-select-1"
              value={selectedMinistry}
              onValueChange={(nextValue) => setSelectedMinistry(nextValue)}
              className="w-full"
            >
              <option value="ALL">All teams</option>
              {ministries.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="report-start-date">From</label>
            <Input
              id="report-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="report-end-date">To</label>
            <Input
              id="report-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-10 pt-2">
          <Figures
            items={[
              { label: "Claims", value: filtered.length },
              { label: "Total claimed", value: formatCurrency(totalClaimed) },
              {
                label: `Paid (${paidClaims.length})`,
                value: formatCurrency(totalPaid),
              },
              { label: "Average claim", value: formatCurrency(averageClaim) },
            ]}
          />
          <TeamSpend data={ministryChartData} />
        </div>
      </div>
    </AppLayout>
  );
}
