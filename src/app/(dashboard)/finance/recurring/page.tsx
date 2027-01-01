"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";
import {
  iamClient,
  masterDataClient,
  claimsClient,
  workspaceStore,
} from "@/lib/domains";
import { formatCurrency, formatDate } from "@/lib/utils/formatters";
import type { RecurringPayment } from "@/lib/types/database";
import {
  maskBankAccountNumber,
  resolveCanonicalBank,
  validateBankAccountString,
} from "@/lib/constants/banks";
import { cn } from "@/lib/utils/cn";

const initial = {
  utility: "",
  payee_id: "",
  ministry_id: "",
  expense_category_id: "",
  amount_mode: "FIXED" as "FIXED" | "VARIABLE",
  fixed_amount: "",
  due_day: "1",
  start_date: new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
  }),
  end_date: "",
  is_active: true,
};

function ordinal(day: number) {
  const suffix =
    day % 100 > 10 && day % 100 < 14
      ? "th"
      : ({ 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th");
  return `${day}${suffix}`;
}

export default function RecurringPage() {
  const [schedules, setSchedules] = useState(
    workspaceStore.getState().recurringPayments,
  );
  const [claims, setClaims] = useState(claimsClient.getClaims());
  const [data, setData] = useState(initial);
  const [id, setId] = useState<string>();
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  useEffect(() => {
    const sync = () => {
      setSchedules(workspaceStore.getState().recurringPayments);
      setClaims(claimsClient.getClaims());
    };
    void workspaceStore
      .refreshDomain("/api/v1/finance")
      .catch(() =>
        setError("Unable to refresh recurring bills. Please reload the page."),
      );
    return workspaceStore.subscribeDomains(
      ["finance", "claims", "iam", "master-data"],
      sync,
    );
  }, []);

  const profiles = iamClient.getProfiles();
  const teams = masterDataClient.getMinistries();
  const categories = masterDataClient.getCategories();

  const selectedPayee = profiles.find((p) => p.id === data.payee_id);
  const missingBankDetails =
    selectedPayee?.payment_method === "BANK_TRANSFER" &&
    (!resolveCanonicalBank(
      selectedPayee.bank_code || selectedPayee.bank_name,
    ) ||
      !selectedPayee.bank_account_holder_name?.trim() ||
      !validateBankAccountString(selectedPayee.bank_account_number || "")
        .valid);

  async function run(action: string, payload: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const r = await workspaceStore.dispatchDomainCommand(
        "/api/v1/finance",
        action,
        payload,
        { skipRefresh: true },
      );
      // The command already succeeded. A refresh failure must not invite a second save.
      void workspaceStore
        .refreshDomain("/api/v1/finance", { forceFresh: true })
        .catch(() =>
          setError(
            "Changes were saved, but the list could not refresh. Reload to see them.",
          ),
        );
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function edit(s: RecurringPayment) {
    setFormOpen(true);
    setError("");
    setId(s.id);
    setData({
      utility: s.utility,
      payee_id: s.payee_id,
      ministry_id: s.ministry_id,
      expense_category_id: s.expense_category_id,
      amount_mode: s.amount_mode,
      fixed_amount: s.fixed_amount == null ? "" : String(s.fixed_amount),
      due_day: String(s.due_day),
      start_date: s.start_date,
      end_date: s.end_date || "",
      is_active: s.is_active,
    });
  }

  const openNewForm = () => {
    setId(undefined);
    setData({
      ...initial,
      start_date: new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kuala_Lumpur",
      }),
    });
    setError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    setId(undefined);
    setData(initial);
    setFormOpen(false);
  };
  const isJompay = selectedPayee?.payment_method === "JOMPAY";
  const generatedClaims = claims.filter((c) => c.recurring_schedule_id);

  return (
    <AppLayout>
      <div className="space-y-10 lg:space-y-14">
        <div className="space-y-6">
          <PageHeader title="Recurring payments">
            <Button disabled={busy} onClick={openNewForm}>
              Add recurring bill
            </Button>
          </PageHeader>

          {!formOpen && error && <Alert variant="destructive">{error}</Alert>}

          {schedules.length === 0 ? (
            <EmptyState title="No recurring bills yet" />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {schedules.map((s) => {
                const prof = profiles.find((p) => p.id === s.payee_id);
                const team = teams.find((t) => t.id === s.ministry_id)?.name;
                return (
                  <li
                    key={s.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-3 py-4 lg:grid-cols-[minmax(0,1fr)_10rem_12rem] lg:items-center lg:gap-x-8"
                  >
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "break-words font-semibold",
                          !s.is_active && "text-muted-foreground",
                        )}
                      >
                        {s.is_active ? s.utility : `${s.utility} · Inactive`}
                      </p>
                      <p className="mt-0.5 break-words text-xs text-muted-foreground">
                        {[
                          prof?.full_name || "Saved payee",
                          prof?.payment_method === "BANK_TRANSFER"
                            ? "Bank transfer"
                            : "JomPAY",
                          team,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={cn(
                          "whitespace-nowrap tabular-nums",
                          s.amount_mode === "FIXED" && "font-semibold",
                        )}
                      >
                        {s.amount_mode === "FIXED"
                          ? Number(s.fixed_amount) > 0
                            ? formatCurrency(s.fixed_amount)
                            : "Fixed amount needed"
                          : "Variable amount"}
                      </p>
                      <p className="mt-0.5 whitespace-nowrap text-xs text-muted-foreground">
                        {ordinal(s.due_day)} of the month
                      </p>
                    </div>
                    <div className="col-span-2 flex gap-2 lg:col-span-1 lg:justify-end">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => edit(s)}
                      >
                        Edit
                      </Button>
                      {s.is_active && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void run("deactivate_recurring_payment", {
                              id: s.id,
                            })
                          }
                        >
                          Deactivate
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <section aria-labelledby="generated-title" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="generated-title" className="section-title">
              Claims created
            </h2>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                const r = await run("run_recurring_payments", {});
                if (r) {
                  setResult(
                    `Drafts created: ${r.generated}. Reminders sent: ${r.reminded}.${r.skipped_invalid_payees ? ` Payment details needed: ${r.skipped_invalid_payees}.` : ""}`,
                  );
                }
              }}
            >
              Create due drafts
            </Button>
          </div>

          {result && (
            <Alert role="status" variant="success">
              {result}
            </Alert>
          )}

          {generatedClaims.length === 0 ? (
            <EmptyState title="No claims created yet" />
          ) : (
            <ul className="divide-y divide-border border-t border-border">
              {generatedClaims.map((c) => {
                const isDraft = c.status === "DRAFT";
                return (
                  <li key={c.id}>
                    <Link
                      href={isDraft ? `/claims/${c.id}/edit` : `/claims/${c.id}`}
                      className="row-link grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-3.5 lg:grid-cols-[minmax(0,1fr)_8rem_9rem_1.25rem] lg:gap-x-8"
                    >
                      <span className="min-w-0">
                        <span className="block break-words font-semibold">
                          {c.purpose || "Recurring payment"}
                        </span>
                        <span className="mt-0.5 block break-words text-xs text-muted-foreground">
                          Due {formatDate(c.recurring_due_date)} ·{" "}
                          {c.claimant_name} ·{" "}
                          {c.payee_payment_method === "BANK_TRANSFER"
                            ? c.bank_name || "Bank transfer"
                            : "JomPAY"}
                        </span>
                      </span>
                      <span className="col-start-1 row-start-2 lg:col-start-auto lg:row-start-auto">
                        <ClaimStatusBadge status={c.status} />
                      </span>
                      <span
                        className={cn(
                          "whitespace-nowrap text-right font-semibold tabular-nums max-lg:col-start-2 max-lg:row-start-1 max-lg:self-start",
                          !c.total_amount && "text-primary",
                        )}
                      >
                        {c.total_amount
                          ? formatCurrency(c.total_amount)
                          : "Amount needed"}
                      </span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-[1.125rem] justify-self-end text-muted-foreground max-lg:col-start-2 max-lg:row-start-2"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Dialog
          open={formOpen}
          onOpenChange={(open) => {
            if (!busy) setFormOpen(open);
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {id ? "Edit recurring bill" : "Add recurring bill"}
            </DialogTitle>
          </DialogHeader>

          <form
            className="[&_label]:text-sm [&_label]:font-medium"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || missingBankDetails) return;
              const r = await run("save_recurring_payment", {
                id,
                ...data,
                fixed_amount:
                  data.amount_mode === "FIXED" ? data.fixed_amount : null,
                expense_category_id: data.expense_category_id || undefined,
                end_date: data.end_date || null,
              });
              if (r) closeForm();
            }}
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4">
              <div className="col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="recurring-payee">Payee</label>
                  <Link
                    className="-my-3 inline-flex min-h-11 items-center rounded text-sm font-semibold text-primary hover:underline"
                    href="/admin/suppliers"
                  >
                    Suppliers
                  </Link>
                </div>
                <Select
                  id="recurring-payee"
                  aria-label="Payee"
                  className="w-full"
                  value={data.payee_id}
                  onValueChange={(nextValue) => {
                    const payeeId = nextValue;
                    const p = profiles.find((prof) => prof.id === payeeId);
                    const utilities = [
                      "Unifi",
                      "Indah Water",
                      "TNB",
                      "Air Selangor",
                    ];
                    if (p?.payment_method === "JOMPAY") {
                      const utility = utilities.includes(data.utility)
                        ? data.utility
                        : "Unifi";
                      const fixed = ["Unifi", "Indah Water"].includes(utility);
                      setData({
                        ...data,
                        payee_id: payeeId,
                        utility,
                        amount_mode: fixed ? "FIXED" : "VARIABLE",
                        fixed_amount: fixed ? data.fixed_amount : "",
                      });
                    } else {
                      setData({
                        ...data,
                        payee_id: payeeId,
                        utility:
                          selectedPayee?.payment_method === "JOMPAY"
                            ? ""
                            : data.utility,
                      });
                    }
                  }}
                  required
                >
                  <option value="">Choose a member or supplier</option>
                  <optgroup label="Members">
                    {profiles
                      .filter(
                        (p) =>
                          !p.is_payee_only &&
                          p.status === "ACTIVE" &&
                          p.payment_method === "BANK_TRANSFER",
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.email})
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Suppliers">
                    {profiles
                      .filter((p) => p.is_payee_only && p.status === "ACTIVE")
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ·{" "}
                          {p.payment_method === "BANK_TRANSFER"
                            ? "Bank transfer"
                            : `JomPAY ${p.jompay_biller_code || ""}`}
                        </option>
                      ))}
                  </optgroup>
                </Select>
                {selectedPayee && (
                  <p className="ref text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {(isJompay
                      ? [
                          `${selectedPayee.jompay_biller_name || "Biller"} ${selectedPayee.jompay_biller_code || ""}`,
                          `Ref ${selectedPayee.jompay_reference_1 || "-"}`,
                          selectedPayee.jompay_reference_2 &&
                            `Ref 2 ${selectedPayee.jompay_reference_2}`,
                        ]
                      : [
                          selectedPayee.bank_name ||
                            selectedPayee.bank_code ||
                            "No bank",
                          maskBankAccountNumber(
                            selectedPayee.bank_account_number || "",
                          ),
                          selectedPayee.bank_account_holder_name ||
                            selectedPayee.full_name,
                        ]
                    )
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {missingBankDetails && (
                  <p role="alert" className="text-destructive">
                    This payee&apos;s bank details are incomplete.
                  </p>
                )}
              </div>

              <div className="col-span-2 space-y-2">
                <label htmlFor="recurring-utility" className="block">
                  {isJompay ? "Utility" : "Payment / Bill title"}
                </label>
                {isJompay ? (
                  <Select
                    id="recurring-utility"
                    aria-label="Utility"
                    className="w-full"
                    value={data.utility}
                    onValueChange={(nextValue) => {
                      const utility = nextValue;
                      setData({
                        ...data,
                        utility,
                        amount_mode: ["Unifi", "Indah Water"].includes(utility)
                          ? "FIXED"
                          : "VARIABLE",
                        fixed_amount: ["Unifi", "Indah Water"].includes(utility)
                          ? data.fixed_amount
                          : "",
                      });
                    }}
                  >
                    {["Unifi", "Indah Water", "TNB", "Air Selangor"].map(
                      (u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ),
                    )}
                  </Select>
                ) : (
                  <Input
                    id="recurring-utility"
                    autoComplete="off"
                    value={data.utility}
                    onChange={(e) =>
                      setData({ ...data, utility: e.target.value })
                    }
                    required
                  />
                )}
              </div>

              {/* A JomPAY utility decides this by itself. */}
              {!isJompay && (
                <div
                  role="group"
                  aria-label="Amount type"
                  className="segmented col-span-2"
                >
                  <button
                    type="button"
                    aria-pressed={data.amount_mode === "FIXED"}
                    onClick={() => setData({ ...data, amount_mode: "FIXED" })}
                  >
                    Fixed amount
                  </button>
                  <button
                    type="button"
                    aria-pressed={data.amount_mode === "VARIABLE"}
                    onClick={() =>
                      setData({
                        ...data,
                        amount_mode: "VARIABLE",
                        fixed_amount: "",
                      })
                    }
                  >
                    Variable amount
                  </button>
                </div>
              )}

              {data.amount_mode === "FIXED" && (
                <div className="space-y-2">
                  <label htmlFor="recurring-fixed-amount" className="block">
                    Fixed amount (RM)
                  </label>
                  <Input
                    id="recurring-fixed-amount"
                    aria-label="Fixed amount (RM)"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    className="tabular-nums"
                    value={data.fixed_amount}
                    onChange={(e) =>
                      setData({ ...data, fixed_amount: e.target.value })
                    }
                    required
                  />
                </div>
              )}

              <div
                className={cn(
                  "space-y-2",
                  data.amount_mode === "VARIABLE" && "col-span-2",
                )}
              >
                <label htmlFor="recurring-due-day" className="block">
                  Due day of month
                </label>
                <Input
                  id="recurring-due-day"
                  aria-label="Due day of month"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  value={data.due_day}
                  onChange={(e) =>
                    setData({ ...data, due_day: e.target.value })
                  }
                  required
                />
                {Number(data.due_day) > 28 && (
                  <p className="text-xs text-muted-foreground">
                    Or the last day, in shorter months
                  </p>
                )}
              </div>

              <div className="col-span-2 space-y-2 sm:col-span-1">
                <label htmlFor="recurring-team" className="block">
                  Team
                </label>
                <Select
                  id="recurring-team"
                  aria-label="Team"
                  className="w-full"
                  value={data.ministry_id}
                  onValueChange={(nextValue) =>
                    setData({ ...data, ministry_id: nextValue })
                  }
                  required
                >
                  <option value="">Choose a team</option>
                  {teams
                    .filter((t) => t.is_active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </Select>
              </div>

              <div className="col-span-2 space-y-2 sm:col-span-1">
                <label htmlFor="recurring-category" className="block">
                  What was it?
                </label>
                <Select
                  id="recurring-category"
                  aria-label="What was it?"
                  className="w-full"
                  value={data.expense_category_id}
                  onValueChange={(nextValue) =>
                    setData({ ...data, expense_category_id: nextValue })
                  }
                >
                  <option value="">Utilities (default)</option>
                  {categories
                    .filter((c) => c.is_active && c.code.startsWith("V2_"))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </Select>
              </div>

              <div className="space-y-2">
                <label htmlFor="recurring-start-date" className="block">
                  Start date
                </label>
                <Input
                  id="recurring-start-date"
                  aria-label="Start date"
                  type="date"
                  value={data.start_date}
                  onChange={(e) =>
                    setData({ ...data, start_date: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="recurring-end-date" className="block">
                  End date{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <Input
                  id="recurring-end-date"
                  aria-label="End date (optional)"
                  type="date"
                  min={data.start_date || undefined}
                  value={data.end_date}
                  onChange={(e) =>
                    setData({ ...data, end_date: e.target.value })
                  }
                />
              </div>

              <label
                htmlFor="recurring-active"
                className="col-span-2 -my-2 flex min-h-11 cursor-pointer items-center gap-2.5"
              >
                <input
                  type="checkbox"
                  id="recurring-active"
                  checked={data.is_active}
                  onChange={(e) =>
                    setData({ ...data, is_active: e.target.checked })
                  }
                  className="size-[1.125rem] shrink-0 accent-primary"
                />
                Active
              </label>
            </div>

            {error && (
              <Alert variant="destructive" className="mt-5">
                {error}
              </Alert>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={closeForm}
              >
                Cancel
              </Button>
              <Button loading={busy} disabled={missingBankDetails}>
                Save recurring bill
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      </div>
    </AppLayout>
  );
}
