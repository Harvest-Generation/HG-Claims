import React from "react";
import { formatRole } from "@/lib/auth/roles";
import { ClaimWorkflowStep, ApprovalAction } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils/formatters";
import { cn } from "@/lib/utils/cn";

interface ClaimTimelineProps {
  steps: ClaimWorkflowStep[];
  actions?: ApprovalAction[];
  claimStatus: string;
}

const STEP_STATUS: Record<string, { label: string; dot: string }> = {
  COMPLETED: { label: "Done", dot: "bg-emerald-600" },
  IN_PROGRESS: { label: "Waiting", dot: "bg-blue-600" },
  RETURNED: { label: "Returned", dot: "bg-primary" },
  REJECTED: { label: "Rejected", dot: "bg-zinc-600" },
};

export function ClaimTimeline({ steps }: ClaimTimelineProps) {
  if (!steps || steps.length === 0) {
    return <p className="py-4 text-muted-foreground">Not submitted yet</p>;
  }

  const sortedSteps = [...steps].sort((a, b) => a.sequence - b.sequence);

  return (
    <ol>
      {sortedSteps.map((step, idx) => {
        const status = STEP_STATUS[step.status] ?? {
          label: "Not started",
          dot: "bg-card ring-2 ring-inset ring-zinc-300",
        };
        const last = idx === sortedSteps.length - 1;
        return (
          <li
            key={step.id || idx}
            className={cn("relative pl-7", !last && "pb-7")}
          >
            {!last && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-[5px] top-3 w-0.5 bg-border"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0 top-[0.3125rem] size-3 rounded-full",
                status.dot,
              )}
            />
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-sans font-semibold">{step.step_name}</h3>
              <span className="shrink-0 text-xs text-muted-foreground">
                {status.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {step.completed_at
                ? `${step.completed_by_user?.full_name || "Approver"} · ${formatDateTime(step.completed_at)}`
                : step.assigned_user?.full_name ||
                  formatRole(step.approver_role || "Approver")}
            </p>
            {step.comments && <p className="mt-1.5">{step.comments}</p>}
          </li>
        );
      })}
    </ol>
  );
}
