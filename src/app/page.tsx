"use client";

import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/context";

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <AuthShell landing>
      <h1 className="font-heading text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.035em] md:text-[clamp(2.5rem,5vw,5.25rem)]">
        Claim back <br />
        what you spent.
      </h1>
      <Link
        href={isAuthenticated ? "/dashboard" : "/login"}
        className={buttonVariants({
          size: "lg",
          className: "mt-7 w-full md:mt-10 md:w-56",
        })}
      >
        {isAuthenticated ? "Open my claims" : "Sign in"}
      </Link>
      {!isAuthenticated && (
        <p className="mt-4 text-muted-foreground">
          New here? Ask Finance for an invite.
        </p>
      )}
    </AuthShell>
  );
}
