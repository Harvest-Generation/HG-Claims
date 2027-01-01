"use client";

import React from "react";
import Link from "next/link";
import { 
  ShieldCheck, 
  Users, 
  Building2, 
  PieChart, 
  History, 
  Settings,
  ArrowRight
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function AdminOverviewPage() {
  const adminModules = [
    {
      title: "Users & Roles",
      desc: "Manage church staff accounts, assign RBAC permissions, and configure bank accounts.",
      icon: <Users className="w-5 h-5 text-zinc-700" />,
      href: "/admin/users",
    },
    {
      title: "Teams",
      desc: "Manage the ministries available on claim forms.",
      icon: <Building2 className="w-5 h-5 text-zinc-700" />,
      href: "/admin/ministries",
    },
    {
      title: "Security Audit Trail",
      desc: "Inspect immutable security logs of every claim submission, approval, edit, and payout.",
      icon: <History className="w-5 h-5 text-zinc-700" />,
      href: "/admin/audit",
    },
    {
      title: "Form & Settings",
      desc: "Customize the guidance banner, upload limits, and payment methods.",
      icon: <Settings className="w-5 h-5 text-zinc-700" />,
      href: "/admin/settings",
    },
  ];

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="pb-2 border-b border-zinc-200/80">
          <h1 className="text-xl font-semibold text-zinc-900">
            System Administration
          </h1>
          <p className="text-xs text-zinc-500">
            Manage users, teams, and claim settings.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {adminModules.map((m) => (
            <Link key={m.href} href={m.href} className="group">
              <div className="h-full p-4 rounded-xl border border-zinc-200/80 bg-card hover:border-zinc-400 transition-colors flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2 rounded-lg bg-zinc-100 text-zinc-700">
                      {m.icon}
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 transition-colors" />
                  </div>
                  <h3 className="text-xs font-semibold text-zinc-900 group-hover:underline">
                    {m.title}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">{m.desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
