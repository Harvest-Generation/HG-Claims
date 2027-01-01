import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

/** Sign-in, sign-up, password and setup pages: one plain form. */
export function AuthShell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-card sm:bg-background sm:px-6 sm:py-10">
      <div className="w-full px-6 pb-10 pt-7 sm:m-auto sm:max-w-[28rem] sm:rounded-3xl sm:bg-card sm:px-10 sm:pb-10 sm:pt-9 sm:shadow-sm">
        <header className="mb-10 sm:mb-9">
          <Link href="/" className="inline-flex rounded">
            <BrandLogo className="text-[1.1875rem] sm:text-[1.1875rem]" />
          </Link>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
