import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

type View = "claims" | "batches";
type Method = "BANK_TRANSFER" | "JOMPAY";

/** Bank Transfer batches have their own page; JomPAY batches share the claims page. */
const ADDRESS: Record<Method, Record<View, string>> = {
  BANK_TRANSFER: { claims: "/finance/claims", batches: "/finance/batches" },
  JOMPAY: {
    claims: "/finance/claims?method=JOMPAY",
    batches: "/finance/claims?method=JOMPAY&view=files",
  },
};

const METHODS: { value: Method; label: string }[] = [
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "JOMPAY", label: "JomPAY" },
];

/** Payments is one place with two views, each split by payment method. */
export function PaymentsTabs({
  active,
  method = "BANK_TRANSFER",
}: {
  active: View;
  method?: Method;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <nav aria-label="Payments" className="segmented w-full sm:w-72">
        <Link
          href={ADDRESS[method].claims}
          aria-current={active === "claims" ? "page" : undefined}
        >
          To pay
        </Link>
        <Link
          href={ADDRESS[method].batches}
          aria-current={active === "batches" ? "page" : undefined}
        >
          Batches
        </Link>
      </nav>
      <nav aria-label="Payment method" className="flex gap-2">
        {METHODS.map(({ value, label }) => (
          <Link
            key={value}
            href={ADDRESS[value][active]}
            aria-current={method === value ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors",
              method === value
                ? "bg-foreground text-card"
                : "bg-muted hover:bg-zinc-200",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
