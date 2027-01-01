"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/context";
import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import { NamePromptDialog } from "./NamePromptDialog";

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, isAuthenticated, isLoading, hasRole } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div
        role="status"
        className="flex min-h-svh items-center justify-center text-sm text-muted-foreground"
      >
        Loading...
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const restricted =
    (pathname.startsWith("/admin") && !hasRole("SYSTEM_ADMIN")) ||
    (pathname.startsWith("/finance") && !hasRole("FINANCE_OFFICER")) ||
    (pathname.startsWith("/approvals") &&
      !hasRole("FINANCE") &&
      !hasRole("TEAM_LEAD"));

  return (
    <div className="min-h-svh lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <div className="hidden w-[15.5rem] shrink-0 print:hidden lg:block">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col lg:py-3 lg:pr-3">
        <main
          id="main-content"
          tabIndex={-1}
          className="workspace-content min-w-0 flex-1 px-5 pb-32 pt-[max(1.75rem,env(safe-area-inset-top,0px))] sm:px-8 lg:rounded-3xl lg:bg-card lg:px-12 lg:pb-14 lg:pt-11 lg:shadow-md"
        >
          {restricted ? (
            <div>
              <h1 className="page-title">No access</h1>
              <p className="mt-3 text-sm text-muted-foreground">
                Your account can&apos;t open this page.
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      <BottomNav />

      {/* In-app prompt for users without a valid real name */}
      <NamePromptDialog />
    </div>
  );
}
