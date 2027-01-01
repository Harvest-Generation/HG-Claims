import React from "react";
import Link from "next/link";

/** Payments is one place with two views. Each keeps its own address. */
export function PaymentsTabs({ active }: { active: "claims" | "batches" }) {
  return (
    <nav aria-label="Payments" className="segmented max-w-sm">
      <Link
        href="/finance/claims"
        aria-current={active === "claims" ? "page" : undefined}
      >
        To pay
      </Link>
      <Link
        href="/finance/batches"
        aria-current={active === "batches" ? "page" : undefined}
      >
        Batches
      </Link>
    </nav>
  );
}
