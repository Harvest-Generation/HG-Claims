"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Plus,
  CheckSquare,
  Wallet,
  BarChart3,
  Settings,
  Users,
  Layers,
  History,
  Bell,
  Building2,
  ShieldCheck,
  FileSpreadsheet
} from "lucide-react";
import { canUserApproveClaim } from "@/lib/auth/permissions";
import { useAuth } from "@/lib/auth/context";
import { canUserCreateClaim } from "@/lib/auth/permissions";
import { claimsClient, workspaceStore } from "@/lib/domains";
import { cn } from "@/lib/utils/cn";
import { BrandLogo } from "@/components/BrandLogo";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const { user, hasRole, canCreateClaim } = useAuth();
  const [approvalsCount, setApprovalsCount] = useState(0);
  const [financeCount, setFinanceCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const updateBadges = () => {
      const all = claimsClient.getClaims(user);

      const pendingApprovals = all.filter(c => canUserApproveClaim(user,c)).length;
      setApprovalsCount(pendingApprovals);

      const pendingFinance = all.filter(c =>
        c.status === "PENDING_FINANCE_REVIEW" || c.status === "APPROVED_FOR_PAYMENT"
      ).length;
      setFinanceCount(pendingFinance);
    };

    updateBadges();
    return workspaceStore.subscribeDomains(["claims", "master-data", "iam"], updateBadges);
  }, [user]);

  const isFinance = hasRole("FINANCE_OFFICER") || hasRole("SYSTEM_ADMIN");
  const isAuditor = hasRole("AUDITOR");
  const isApprover = isFinance || hasRole("TEAM_LEAD");
  const isAdmin = hasRole("SYSTEM_ADMIN");
  const canCreate = canCreateClaim() || canUserCreateClaim(user);

  const navItem = (href: string, label: string, icon: React.ReactNode, badge?: number, exact = false) => {
    const isActive = exact ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={isActive ? "page" : undefined}
        onClick={onNavigate}
        className={cn(
          "flex min-h-11 items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors group",
          isActive
            ? "bg-accent text-accent-foreground font-semibold"
            : "text-foreground hover:bg-muted/60"
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={cn("transition-colors shrink-0", isActive ? "text-primary" : "text-foreground")}>
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </div>
        {typeof badge === "number" && badge > 0 && (
          <span
            className={cn(
              "px-1 text-xs font-semibold tabular-nums shrink-0",
              isActive
                ? "text-primary"
                : "text-primary"
            )}
          >
            {badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className="flex flex-col h-full bg-background text-foreground p-3 select-none">
      {/* Brand Header */}
      <div className="px-3 py-2 mb-6 flex items-start justify-between">
        <div>
          <Link href="/dashboard" onClick={onNavigate} aria-label="Harvest Generation dashboard" className="block w-fit">
            <BrandLogo priority className="text-[1.3125rem] text-foreground sm:text-[1.375rem]" />
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">Expense claims</p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="-mr-2 -mt-1.5 flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            aria-label="Close menu"
          >
            <span className="text-xl leading-none">&times;</span>
          </button>
        )}
      </div>

      {/* Primary Action - Only for Claimants and Admins */}
      {canCreate && (
        <div className="px-1 mb-3">
          <Link
            href="/claims/new"
            onClick={onNavigate}
            className="flex min-h-11 items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Submit Claim</span>
          </Link>
        </div>
      )}

      {/* Navigation Groups */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-0.5">
        {/* Workspace */}
        <div className="space-y-0.5">
          <div className="px-2 pb-1 text-xs text-muted-foreground">
            Workspace
          </div>
          {navItem("/dashboard", "Dashboard", <LayoutDashboard className="size-5" />, undefined, true)}
          {navItem("/claims", "My Claims", <FileText className="size-5" />, undefined, true)}
        </div>

        {/* Approver Inbox */}
        {isApprover && (
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-xs text-muted-foreground">
              Review
            </div>
            {navItem("/approvals", "Pending Approval", <CheckSquare className="size-5" />, approvalsCount)}
          </div>
        )}

        {/* Finance / Auditing */}
        {(isFinance || isAuditor) && (
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-xs text-muted-foreground">
              {isFinance ? "Finance" : "Auditing & Reports"}
            </div>
            {navItem("/finance", isFinance ? "Finance Overview" : "Overview", <Wallet className="size-5" />, isFinance ? financeCount : undefined, true)}
            {navItem("/finance/claims", "Reimbursements", <Layers className="size-5" />)}
            {navItem("/finance/recurring", "Recurring payments", <FileSpreadsheet className="size-5" />)}
            {navItem("/finance/batches", "Disbursement Batches", <FileSpreadsheet className="size-5" />)}
            {navItem("/finance/reports", "Reports", <BarChart3 className="size-5" />)}
          </div>
        )}

        {/* Administration */}
        {isAdmin && (
          <div className="space-y-0.5">
            <div className="px-2 pb-1 text-xs text-muted-foreground">
              Admin
            </div>
            {navItem("/admin", "Overview", <ShieldCheck className="size-5" />, undefined, true)}
            {navItem("/admin/suppliers", "Suppliers", <Users className="size-5" />)}
            {navItem("/admin/categories", "Expense classifications", <Layers className="size-5" />)}
            {navItem("/admin/dropdowns", "Dropdown lists", <Layers className="size-5" />)}
            {navItem("/admin/users", "Users & invitations", <Users className="size-5" />)}
            {navItem("/admin/ministries", "Teams", <Building2 className="size-5" />)}
            {navItem("/admin/audit", "Audit Trail", <History className="size-5" />)}
            {navItem("/admin/settings", "Form & Settings", <Settings className="size-5" />)}
          </div>
        )}

        {/* Account */}
        <div className="space-y-0.5">
          <div className="px-2 pb-1 text-xs text-muted-foreground">
            Account
          </div>
          {navItem("/notifications", "Notifications", <Bell className="size-5" />)}
        </div>
      </div>

      {/* Footer Org Info */}
      <div className="pt-3 mt-auto px-2 flex items-center gap-3 text-sm font-semibold">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-300">{user?.full_name?.charAt(0)}</span>
        <span className="truncate">{user?.full_name}</span>
      </div>
    </aside>
  );
}
