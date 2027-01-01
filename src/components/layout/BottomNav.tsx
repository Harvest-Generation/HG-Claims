"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CreditCard,
  FileText,
  House,
  LogOut,
  Menu,
  Plus,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { canUserCreateClaim } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils/cn";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getNavigation, isNavItemActive, type NavItem } from "./navigation";
import { useWorkspaceCounts } from "./useWorkspaceCounts";

const tabClass =
  "relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs transition-[transform,color] duration-100 active:scale-[.97]";

function Count({ value }: { value?: number }) {
  if (!value) return null;
  return (
    <span className="absolute left-[calc(50%+0.375rem)] top-1 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] font-semibold leading-none text-primary-foreground">
      {value > 99 ? "99+" : value}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hasRole, canCreateClaim, logout } = useAuth();
  const counts = useWorkspaceCounts();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => setMoreOpen(false), [pathname]);

  if (!user) return null;
  // The claim form has its own bar with the total and Submit.
  if (pathname === "/claims/new" || pathname.endsWith("/edit")) return null;

  const isAdmin = hasRole("SYSTEM_ADMIN");
  const isFinance = hasRole("FINANCE_OFFICER") || isAdmin;
  const isTeamLead = hasRole("TEAM_LEAD");
  const canCreate = canCreateClaim() || canUserCreateClaim(user);
  const { main, work } = getNavigation({
    isFinance,
    isAuditor: hasRole("AUDITOR"),
    isApprover: isFinance || isTeamLead,
    isAdmin,
    counts,
  });

  const tabs: NavItem[] = [
    { href: "/dashboard", label: "Home", icon: House },
    { href: "/claims", label: "Claims", icon: FileText },
  ];
  // The fourth tab is whatever this person does most.
  const fourth: NavItem = isFinance
    ? {
        href: "/finance/claims",
        label: "Payments",
        icon: CreditCard,
        count: counts.toPay,
        match: ["/finance/batches"],
      }
    : isTeamLead
      ? {
          href: "/approvals",
          label: "Approve",
          icon: Check,
          count: counts.approvals,
        }
      : {
          href: "/notifications",
          label: "Alerts",
          icon: Bell,
          count: counts.unread,
        };
  const shown = new Set([...tabs, fourth].map((item) => item.href));
  const rest = [...main, ...work].filter((item) => !shown.has(item.href));
  const restCount = rest.reduce((sum, item) => sum + (item.count ?? 0), 0);
  const restActive =
    pathname === "/profile" ||
    rest.some((item) => isNavItemActive(item, pathname));

  const tab = (item: NavItem) => {
    const active = isNavItemActive(item, pathname);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          tabClass,
          active ? "font-semibold text-primary" : "font-medium",
        )}
      >
        <Icon aria-hidden="true" className="size-[1.375rem]" strokeWidth={1.75} />
        {item.label}
        <Count value={item.count} />
      </Link>
    );
  };

  const row =
    "flex min-h-[3.25rem] w-full items-center gap-4 rounded-lg px-3 text-base font-medium transition-colors active:bg-muted";

  return (
    <>
      <div className="scroll-fade-up pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-10 print:hidden lg:hidden">
        <nav
          aria-label="Main"
          className="glass pointer-events-auto mx-auto flex h-16 max-w-lg items-center gap-0.5 rounded-3xl px-1.5 shadow-lg"
        >
          {tabs.map(tab)}
          {canCreate && (
            <Link
              href="/claims/new"
              aria-label="Submit Claim"
              className="mx-1 flex h-12 w-[3.25rem] shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground transition-transform duration-100 active:scale-[.97]"
            >
              <Plus aria-hidden="true" className="size-6" />
            </Link>
          )}
          {tab(fourth)}
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={cn(
              tabClass,
              restActive ? "font-semibold text-primary" : "font-medium",
            )}
          >
            <Menu aria-hidden="true" className="size-[1.375rem]" strokeWidth={1.75} />
            More
            <Count value={restCount} />
          </button>
        </nav>
      </div>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogHeader className="mb-3">
          <DialogTitle>{user.full_name || "Menu"}</DialogTitle>
        </DialogHeader>
        <div className="-mx-3">
          {rest.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(row, active && "bg-muted font-semibold")}
              >
                <Icon aria-hidden="true" className="size-[1.375rem]" strokeWidth={1.75} />
                {item.label}
                {!!item.count && (
                  <span className="ml-auto text-sm font-semibold text-primary">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
          <Link href="/profile" onClick={() => setMoreOpen(false)} className={row}>
            <UserRound aria-hidden="true" className="size-[1.375rem]" strokeWidth={1.75} />
            My profile
          </Link>
          <button
            type="button"
            className={row}
            onClick={async () => {
              setMoreOpen(false);
              await logout();
              router.push("/login");
            }}
          >
            <LogOut aria-hidden="true" className="size-[1.375rem]" strokeWidth={1.75} />
            Sign Out
          </button>
        </div>
      </Dialog>
    </>
  );
}
