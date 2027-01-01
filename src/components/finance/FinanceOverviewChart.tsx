"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface FinanceOverviewChartProps {
  data: Array<{ name: string; total: number }>;
}

export default function FinanceOverviewChart({ data }: FinanceOverviewChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data || []} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
        <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#F1EAE2" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 10, fill: "#6A6058" }}
          interval={0}
          axisLine={{ stroke: "#E9E1D8" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 10, fill: "#6A6058" }}
          axisLine={{ stroke: "#E9E1D8" }}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "rgb(var(--muted))", opacity: 0.55 }}
          formatter={(val: number | string) => [`RM ${Number(val).toFixed(2)}`, "Total Spend"]}
          contentStyle={{
            borderRadius: "8px",
            fontSize: "11px",
            border: "1px solid #E9E1D8",
            boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
          }}
        />
        <Bar
          dataKey="total"
          fill="rgb(var(--primary))"
          maxBarSize={56}
          radius={[8, 8, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
