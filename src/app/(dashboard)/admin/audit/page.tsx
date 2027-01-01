"use client";

import React, { useState, useEffect } from "react";
import { Search } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { iamClient, notificationClient, workspaceStore } from "@/lib/domains";
import { useAuth } from "@/lib/auth/context";
import { AuditLog } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils/formatters";

/** Codes whose plain reading would be unclear or clumsy. */
const ACTIONS: Record<string, string> = {
  STEP_APPROVED: "Claim approved by Team Lead",
  CLAIM_RETURNED_FOR_CLARIFICATION: "Claim sent back for a fix",
  RETURN_FOR_CLARIFICATION: "Claim sent back for a fix",
  FINANCE_VERIFICATION: "Claim checked by Finance",
  ADMIN_CORRECTION: "Claim corrected by Finance",
  VERIFY_PAYMENT_DETAILS: "Bank details verified",
  VERIFY_CLAIM_PAYMENT_DETAILS: "Claim bank details verified",
  UPSERT_PAYEE_BANK_PROFILE: "Supplier bank details saved",
  COMPLETE_ONBOARDING: "Account set up",
  CONSUME_SIGNUP_INVITATION: "Invitation used",
  FINALIZE_REIMBURSEMENT_BATCH: "Payment batch created",
  EXPORT_REIMBURSEMENT_BATCH_XLS: "Payment batch file downloaded",
  SUBMIT_BATCH_TO_BANK: "Payment batch sent to bank",
  RECONCILE_BATCH_INSTRUCTION: "Bank result recorded",
  DISBURSE_REIMBURSEMENT_BATCH: "Payment batch paid",
  VOID_REIMBURSEMENT_BATCH: "Payment batch cancelled",
  FINALIZE_JOMPAY_BATCH: "JomPAY batch created",
  EXPORT_JOMPAY_BATCH_XLSX: "JomPAY batch file downloaded",
};

const VERBS: Record<string, string> = {
  INSERT: "added",
  CREATE: "added",
  UPDATE: "changed",
  UPDATED: "changed",
  DELETE: "deleted",
  REVOKE: "revoked",
  DUPLICATE: "duplicated",
};

const RECORDS: Record<string, string> = {
  profiles: "Person or supplier",
  user_roles: "Role",
  ministries: "Team",
  ministry: "Team",
  ministry_budgets: "Team budget",
  ministry_team_leads: "Team Lead",
  expense_categories: "Expense classification",
  category: "Expense classification",
  claim_dropdown_values: "Dropdown name",
  system_settings: "Form settings",
  claim_expenses: "Claim expense",
  claim_attachments: "Claim receipt",
  claim_workflows: "Claim approval",
  claim_workflow_steps: "Claim approval step",
  approval_actions: "Claim decision",
  finance_reviews: "Finance review",
  reimbursement_batches: "Payment batch",
  reimbursement_batch_instructions: "Bank transfer",
  signup_invitation: "Invitation link",
  signup_invitations: "Invitation link",
  cost_centre: "Cost centre",
};

const sentence = (code: string) => {
  const words = code.replaceAll("_", " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const recordLabel = (type: string) => {
  const key = type.toLowerCase();
  return RECORDS[key] || sentence(key.replace(/ies$/, "y").replace(/s$/, ""));
};

/** Turns any action code into words, including codes added later. */
function actionLabel(log: AuditLog) {
  const code = log.action.toUpperCase();
  if (ACTIONS[code]) return ACTIONS[code];
  if (VERBS[code]) return `${recordLabel(log.entity_type)} ${VERBS[code]}`;
  const [first, ...rest] = code.split("_");
  if (rest.length && VERBS[first])
    return `${recordLabel(rest.join("_"))} ${VERBS[first]}`;
  return sentence(code);
}

const show = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "Empty"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

function Changes({ log }: { log: AuditLog }) {
  const before = log.before_data;
  const after = log.after_data;
  if (!after) return null;
  const keys = Object.keys(after).filter(
    (key) => !before || show(before[key]) !== show(after[key]),
  );
  if (!keys.length) return null;
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center rounded text-xs font-semibold text-muted-foreground hover:text-foreground">
        Details
      </summary>
      <dl className="grid gap-x-8 gap-y-2.5 pb-2 text-xs sm:grid-cols-2">
        {keys.map((key) => (
          <div key={key} className="min-w-0">
            <dt className="text-muted-foreground">{sentence(key)}</dt>
            <dd className="[overflow-wrap:anywhere]">
              {before && `${show(before[key])} → `}
              {show(after[key])}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function AuditTrailPage() {
  const { hasRole, isLoading } = useAuth();
  const isAdmin = hasRole("FINANCE");
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    const sync = () => {
      setLogs(notificationClient.getAuditLogs());
    };
    sync();
    if (notificationClient.getAuditLogs().length === 0) {
      void workspaceStore.refreshDomain("/api/v1/notifications").catch(() => {});
    }
    return workspaceStore.subscribeDomains(["notifications"], sync);
  }, [isAdmin]);

  if (!isLoading && !isAdmin) {
    return (
      <AppLayout>
        <div>
          <EmptyState title="Only Finance can see the audit log" />
        </div>
      </AppLayout>
    );
  }

  // Some entries store only the person's id.
  const names = new Map(iamClient.getProfiles().map((p) => [p.id, p.full_name]));
  const actorName = (l: AuditLog) =>
    l.actor_name ||
    (l.actor_id && names.get(l.actor_id)) ||
    l.actor_email ||
    "Unknown";

  const filtered = logs.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.action.toLowerCase().includes(q) ||
      actionLabel(l).toLowerCase().includes(q) ||
      actorName(l).toLowerCase().includes(q) ||
      l.entity_id.toLowerCase().includes(q)
    );
  });

  const record = (l: AuditLog) => (
    <>
      {recordLabel(l.entity_type)}{" "}
      <span className="ref">{l.entity_id.slice(-8)}</span>
    </>
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Audit log"
          back={{ href: "/admin", label: "Settings" }}
        />
        <div className="relative sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            aria-label="Search the audit log"
            placeholder="Search action or person"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-input bg-popover pl-10 pr-3 text-sm"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState title={logs.length ? "No matching entries" : "No entries yet"} />
        ) : (
          <>
            <ul className="divide-y divide-border xl:hidden">
              {filtered.map((l) => (
                <li key={l.id} className="py-3.5">
                  <p className="font-semibold">{actionLabel(l)}</p>
                  <p className="mt-0.5 [overflow-wrap:anywhere]">
                    {actorName(l)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(l.created_at)} · {record(l)}
                  </p>
                  <Changes log={l} />
                </li>
              ))}
            </ul>
            <table className="data-table hidden table-fixed xl:table">
              <thead>
                <tr>
                  <th scope="col">Action</th>
                  <th scope="col" className="w-[26%]">
                    Person
                  </th>
                  <th scope="col" className="w-[22%]">
                    Record
                  </th>
                  <th scope="col" className="w-[17%]">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => (
                  <tr key={l.id} className="[&>td]:align-top">
                    <td>
                      <p className="font-semibold">{actionLabel(l)}</p>
                      <Changes log={l} />
                    </td>
                    <td className="[overflow-wrap:anywhere]">
                      {actorName(l)}
                      {l.actor_email && l.actor_email !== actorName(l) && (
                        <span className="block text-xs text-muted-foreground">
                          {l.actor_email}
                        </span>
                      )}
                    </td>
                    <td className="text-muted-foreground">{record(l)}</td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {formatDateTime(l.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </AppLayout>
  );
}
