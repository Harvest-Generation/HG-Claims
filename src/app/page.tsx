"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/context";

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="flex min-h-svh flex-col justify-between gap-12 bg-primary px-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-7 text-primary-foreground sm:px-10 sm:pb-10 sm:pt-9">
      <h1 className="-ml-[0.04em] font-heading text-[17vw] font-semibold leading-[0.95] tracking-[-0.045em] md:text-[10.6vw]">
        Harvest <span className="max-md:block">Generation</span>
      </h1>
      <div className="md:flex md:items-end md:justify-between md:gap-10">
        <div>
          <p className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
            Expense claims
          </p>
          {!isAuthenticated && (
            <p className="mt-1.5">New here? Ask Finance for an invite.</p>
          )}
        </div>
        <Link
          href={isAuthenticated ? "/dashboard" : "/login"}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-card font-semibold text-foreground transition-colors hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card md:mt-0 md:w-52"
        >
          {isAuthenticated ? "Open my claims" : "Sign in"}
        </Link>
      </div>
    </main>
  );
}
