"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Plus, Search, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { canUserCreateClaim } from "@/lib/auth/permissions";
import { currentUserRoles, formatRole } from "@/lib/auth/roles";
import { cn } from "@/lib/utils/cn";
import { BrandLogo } from "@/components/BrandLogo";
import { buttonVariants } from "@/components/ui/button";
import { getNavigation, isNavItemActive, type NavItem } from "./navigation";
import { useWorkspaceCounts } from "./useWorkspaceCounts";

export function Avatar({
  name,
  url,
}: {
  name?: string | null;
  url?: string | null;
}) {
  const initials = (name || "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-300 text-xs font-semibold"
    >
      {url ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

function SidebarLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavItemActive(item, pathname);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
        active ? "bg-muted font-semibold" : "font-medium hover:bg-muted/60",
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
      <span className="truncate">{item.label}</span>
      {!!item.count && (
        <span className="ml-auto text-xs font-semibold tabular-nums text-primary">
          {item.count}
          <span className="sr-only"> waiting</span>
        </span>
      )}
    </Link>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const roles = currentUserRoles(user?.roles);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const item =
    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-muted";

  return (
    <div ref={container} className="relative px-4 pb-3 pt-2">
      {open && (
        <div
          id="profile-menu"
          className="pop absolute inset-x-4 bottom-full origin-bottom-left rounded-xl bg-popover p-1.5 shadow-xl"
        >
          <p className="truncate px-3 pb-1.5 pt-2 text-xs text-muted-foreground">
            {user?.email}
          </p>
          <Link href="/profile" onClick={() => setOpen(false)} className={item}>
            <UserRound aria-hidden="true" className="size-5" strokeWidth={1.75} />
            My profile
          </Link>
          <button
            type="button"
            className={item}
            onClick={async () => {
              setOpen(false);
              await logout();
              router.push("/login");
            }}
          >
            <LogOut aria-hidden="true" className="size-5" strokeWidth={1.75} />
            Sign Out
          </button>
        </div>
      )}
      <button
        ref={trigger}
        type="button"
        aria-label={`Account menu, ${user?.full_name ?? "profile"}`}
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors hover:bg-muted/60"
      >
        <Avatar name={user?.full_name} url={user?.avatar_url} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold">
            {user?.full_name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {roles.length ? roles.map(formatRole).join(", ") : "Member"}
          </span>
        </span>
      </button>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, hasRole, canCreateClaim } = useAuth();
  const [query, setQuery] = useState("");
  const counts = useWorkspaceCounts();

  const isAdmin = hasRole("SYSTEM_ADMIN");
  const isFinance = hasRole("FINANCE_OFFICER") || isAdmin;
  const isAuditor = hasRole("AUDITOR");
  const isApprover = isFinance || hasRole("TEAM_LEAD");
  const canCreate = canCreateClaim() || canUserCreateClaim(user);
  const { main, work } = getNavigation({
    isFinance,
    isAuditor,
    isApprover,
    isAdmin,
    counts,
  });
  // The form has its own Submit button; a second one here would compete.
  const onClaimForm = pathname === "/claims/new" || pathname.endsWith("/edit");

  return (
    <div className="sticky top-0 flex h-svh flex-col">
      <nav
        aria-label="Main"
        className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-4 pb-3 pt-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href="/dashboard"
          aria-label="Harvest Generation home"
          className="mb-5 block w-fit rounded px-3"
        >
          <BrandLogo className="text-[1.1875rem] sm:text-[1.1875rem]" />
        </Link>
        {canCreate && !onClaimForm && (
          <Link
            href="/claims/new"
            className={buttonVariants({ className: "!mb-3 w-full" })}
          >
            <Plus aria-hidden="true" className="size-[1.125rem]" />
            Submit Claim
          </Link>
        )}
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const value = query.trim();
            if (value) router.push(`/claims?search=${encodeURIComponent(value)}`);
          }}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 transition-colors focus-within:bg-muted hover:bg-muted/60"
        >
          <Search
            aria-hidden="true"
            className="size-5 shrink-0"
            strokeWidth={1.75}
          />
          <input
            type="search"
            aria-label="Search claims"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded bg-transparent text-sm font-medium placeholder:text-foreground"
          />
        </form>
        {main.map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} />
        ))}
        {work.length > 0 && (
          <>
            <p className="px-3 pb-1.5 pt-5 text-xs text-muted-foreground">
              {isFinance ? "Finance" : isAuditor ? "Reports" : "Team lead"}
            </p>
            {work.map((item) => (
              <SidebarLink key={item.href} item={item} pathname={pathname} />
            ))}
          </>
        )}
      </nav>
      <ProfileMenu />
    </div>
  );
}
