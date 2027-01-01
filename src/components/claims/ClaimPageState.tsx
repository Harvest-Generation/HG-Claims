import React from "react";
import { Loader2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";

/** Shown by the claim pages before there is a claim to draw. */
export function ClaimLoading() {
  return (
    <div role="status" className="flex justify-center py-24">
      <Loader2
        aria-hidden="true"
        className="size-6 animate-spin text-muted-foreground"
      />
      <span className="sr-only">Loading claim</span>
    </div>
  );
}

export function ClaimNotFound({
  back,
}: {
  back: { href: string; label: string };
}) {
  return (
    <div>
      <PageHeader title="Claim not found" back={back} />
    </div>
  );
}
