"use client";

import { Select } from "@/components/ui/select";
import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  FileSpreadsheet
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, masterDataClient, workspaceStore } from "@/lib/domains";
import { Claim } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/formatters";
import { generateClaimsCsv, downloadCsv } from "@/lib/utils/export-csv";

const FinanceReportChart = dynamic(
  () => import("@/components/finance/FinanceReportChart"),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full rounded-lg bg-zinc-50 animate-pulse" />
    ),
  }
);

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
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-zinc-200/80">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900">
              Financial Reporting
            </h1>
            <p className="text-xs text-zinc-500">
              Audit spend allocations, export monthly reconciliation files, and analyze budget utilization.
            </p>
          </div>

          <Button
            onClick={handleExportCsv}
            size="sm"
            className="h-8 bg-primary hover:bg-primary-hover text-white gap-1.5 text-xs font-medium"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Download CSV</span>
          </Button>
        </div>

        {/* Filter Bar */}
        <div className="filter-bar grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="reports-select-1" className="text-xs font-medium text-zinc-400">Team</label>
            <Select id="reports-select-1"
              value={selectedMinistry}
              onValueChange={(nextValue) => setSelectedMinistry(nextValue)}
              className="w-full"
            >
              <option value="ALL">All Teams</option>
              {ministries.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <label htmlFor="report-start-date" className="text-xs font-medium text-zinc-400">From Date</label>
            <input
              id="report-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-8 w-full rounded-lg border border-zinc-200 bg-card px-2.5 text-xs font-mono"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="report-end-date" className="text-xs font-medium text-zinc-400">To Date</label>
            <input
              id="report-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-8 w-full rounded-lg border border-zinc-200 bg-card px-2.5 text-xs font-mono"
            />
          </div>
        </div>

        {/* 4 Reporting Metric Summary Cards */}
        <div className="report-metrics grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-card">
            <span className="text-xs font-medium text-zinc-500 block mb-1">Total Claims</span>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums">{filtered.length}</p>
            <span className="text-xs text-zinc-400 block mt-0.5">Matching filter</span>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-card">
            <span className="text-xs font-medium text-zinc-500 block mb-1">Total Claim Value</span>
            <p className="text-xl font-semibold tabular-nums text-zinc-900">{formatCurrency(totalClaimed)}</p>
            <span className="text-xs text-zinc-400 block mt-0.5">Gross claimed amount</span>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-card">
            <span className="text-xs font-medium text-zinc-500 block mb-1">Processed</span>
            <p className="text-xl font-semibold tabular-nums text-emerald-800">{formatCurrency(totalPaid)}</p>
            <span className="text-xs text-zinc-400 block mt-0.5">{paidClaims.length} vouchers reimbursed</span>
          </div>

          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-card">
            <span className="text-xs font-medium text-zinc-500 block mb-1">Average Voucher</span>
            <p className="text-xl font-semibold tabular-nums text-zinc-900">{formatCurrency(averageClaim)}</p>
            <span className="text-xs text-zinc-400 block mt-0.5">Per submission</span>
          </div>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="min-w-0 lg:col-span-12 border-zinc-200/80">
            <CardHeader className="py-3 px-4 border-b border-zinc-100">
              <CardTitle className="text-xs font-semibold text-zinc-900">
                Expenditure by Team
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="h-64 w-full overflow-hidden">
                <FinanceReportChart data={ministryChartData} />
              </div>
            </CardContent>
          </Card>


        </div>
      </div>
    </AppLayout>
  );
}
