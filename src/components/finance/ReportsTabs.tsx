import React from "react";
import Link from "next/link";

/** Reports is one place with two views. Each keeps its own address. */
export function ReportsTabs({ active }: { active: "overview" | "claims" }) {
  return (
    <nav aria-label="Reports" className="segmented w-full sm:w-72">
      <Link
        href="/finance"
        aria-current={active === "overview" ? "page" : undefined}
      >
        Overview
      </Link>
      <Link
        href="/finance/reports"
        aria-current={active === "claims" ? "page" : undefined}
      >
        Claims
      </Link>
    </nav>
  );
}
