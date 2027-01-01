import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { cn } from "@/lib/utils/cn";

const LINES = [
  ["Volunteer lunch", "186.00"],
  ["Craft supplies", "84.40"],
  ["Parking", "42.00"],
];

/** Decoration only: a receipt feeding out of a slot. */
function ReceiptPanel({
  print,
  className,
}: {
  print?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative select-none justify-center overflow-hidden rounded-3xl bg-primary md:sticky md:top-3 md:h-[calc(100svh-1.5rem)]",
        className,
      )}
    >
      <div className="receipt-slot">
        <div className={cn("receipt", print && "receipt-print")}>
          <div className="receipt-paper">
            <p className="font-heading text-lg font-semibold tracking-tight md:text-xl">
              Harvest Generation
            </p>
            <p className="ref mt-0.5 text-xs text-muted-foreground">
              HG-2026-000217
            </p>
            <div className="mt-5 space-y-2 text-sm md:mt-9 md:space-y-3.5 md:text-base">
              {LINES.map(([name, amount]) => (
                <p key={name} className="flex justify-between gap-4">
                  <span>{name}</span>
                  <span className="tabular-nums">{amount}</span>
                </p>
              ))}
            </div>
            <div className="mt-5 flex items-baseline justify-between border-t border-dashed border-input pt-4 md:mt-8 md:pt-7">
              <span className="text-sm font-medium">Total</span>
              <span className="font-heading text-2xl font-semibold tracking-tight tabular-nums md:text-[2rem]">
                RM 312.40
              </span>
            </div>
            <p className="mt-4 w-fit max-md:[@media(max-height:700px)]:hidden md:mt-8 rounded-sm bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
              Approved
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Pages seen before signing in. The landing page shows the receipt on phones
 * too; forms leave that room to the fields and the keyboard.
 */
export function AuthShell({
  children,
  landing = false,
}: {
  children?: React.ReactNode;
  landing?: boolean;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background p-3 md:grid md:grid-cols-2 md:items-start">
      {landing && (
        <div className="px-3 pb-4 pt-3 md:hidden">
          <BrandLogo className="text-[1.1875rem] sm:text-[1.1875rem]" />
        </div>
      )}
      <ReceiptPanel
        print={landing}
        className={
          landing
            ? "flex h-[46svh] max-h-[24.5rem] shrink-0 md:order-2 md:max-h-none"
            : "hidden md:order-2 md:flex"
        }
      />
      <div className="flex flex-1 flex-col px-3 py-4 sm:px-8 md:min-h-[calc(100svh-1.5rem)] md:px-7 md:py-7 lg:px-12 lg:py-9">
        <header className={cn(landing && "max-md:hidden")}>
          <Link href="/" className="inline-flex rounded">
            <BrandLogo className="text-[1.1875rem] sm:text-[1.1875rem]" />
          </Link>
        </header>
        <main
          className={cn(
            "mx-auto w-full max-w-[25rem]",
            landing
              ? "flex flex-1 flex-col justify-end pb-2 pt-6 md:mx-0 md:max-w-none md:justify-center lg:pb-16"
              : "pb-10 pt-12 sm:my-auto sm:py-12",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
