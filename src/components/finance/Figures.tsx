import React from "react";
import Link from "next/link";

export interface Figure {
  label: string;
  value: React.ReactNode;
  href?: string;
}

/** Plain figures in a row. A figure with an address opens the claims behind it. */
export function Figures({ items }: { items: Figure[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
      {items.map(({ label, value, href }) => (
        <div key={label} className="flex flex-col">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 whitespace-nowrap font-heading text-xl font-semibold tabular-nums tracking-tight lg:text-2xl">
            {href ? (
              <Link
                href={href}
                aria-label={`${label}: ${value}`}
                className="-my-1.5 inline-flex min-h-11 min-w-11 items-center rounded underline decoration-border decoration-2 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
              >
                {value}
              </Link>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
