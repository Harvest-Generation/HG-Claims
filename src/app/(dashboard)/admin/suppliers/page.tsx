"use client";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { PayeeDetails } from "@/components/finance/PayeeDetails";
import { iamClient, workspaceStore } from "@/lib/domains";
import { MALAYSIAN_BANKS, maskBankAccountNumber } from "@/lib/constants/banks";
import {
  payeeForm,
  payeePayload,
  isBankDetailsVerified,
  paymentFieldLabels,
  type PaymentDetailChange,
} from "@/lib/payees";
import { formatDateTime } from "@/lib/utils/formatters";
import type { PayeePaymentMethod, Profile } from "@/lib/types/database";

const row =
  "xl:grid xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1.3fr)_11rem_19.5rem] xl:items-center xl:gap-6";

export default function SuppliersPage() {
  const [profiles, setProfiles] = useState(iamClient.getProfiles());
  const [dialog, setDialog] = useState<"edit" | "review" | "history" | null>(
    null,
  );
  const [selected, setSelected] = useState<Profile>();
  const [data, setData] = useState(payeeForm());
  const [checked, setChecked] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<PaymentDetailChange[]>([]);
  useEffect(
    () =>
      workspaceStore.subscribeDomains(["iam"], () =>
        setProfiles(iamClient.getProfiles()),
      ),
    [],
  );
  const suppliers = profiles.filter(
    (p) =>
      p.is_payee_only &&
      p.full_name.toLowerCase().includes(search.toLowerCase()) &&
      (status === "ALL" || p.status === status),
  );
  function close() {
    if (!busy) {
      setDialog(null);
      setError("");
    }
  }
  function edit(profile?: Profile) {
    setSelected(profile);
    setData(payeeForm(profile));
    setError("");
    setDialog("edit");
  }
  function review(profile: Profile) {
    setSelected(profile);
    setChecked(false);
    setError("");
    setDialog("review");
  }
  async function run(work: () => Promise<unknown>) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update supplier.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  const field = (
    key: keyof ReturnType<typeof payeeForm>,
    label: string,
    required = true,
  ) => (
    <div key={key} className="space-y-1.5">
      <Label htmlFor={`payee-${key}`}>{label}</Label>
      <Input
        id={`payee-${key}`}
        value={data[key]}
        onChange={(e) => setData({ ...data, [key]: e.target.value })}
        required={required}
        disabled={busy}
        maxLength={key === "full_name" ? 150 : undefined}
      />
    </div>
  );
  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Suppliers and payment details"
          back={{ href: "/admin", label: "Settings" }}
        >
          <Button onClick={() => edit()}>Add supplier</Button>
        </PageHeader>
        {!dialog && error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              aria-label="Search suppliers"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-input bg-popover pl-10 pr-3 text-sm"
            />
          </div>
          <Select
            aria-label="Supplier status"
            className="w-36 shrink-0"
            value={status}
            onValueChange={(nextValue) => setStatus(nextValue)}
          >
            <option value="ALL">All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </div>
        {!suppliers.length ? (
          <EmptyState
            title={
              search || status !== "ALL"
                ? "No matching suppliers"
                : "No suppliers yet"
            }
          />
        ) : (
          <div>
            <div
              aria-hidden="true"
              className={`${row} hidden border-b border-border pb-2.5 text-xs font-medium text-muted-foreground`}
            >
              <span>Supplier</span>
              <span>Pays to</span>
              <span>Bank details</span>
            </div>
            <ul className="divide-y divide-border">
              {suppliers.map((p) => {
                const jompay = p.payment_method === "JOMPAY";
                const verified = isBankDetailsVerified(p);
                return (
                  <li key={p.id} className={`${row} py-4 xl:py-3`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="min-w-0 break-words font-semibold">
                        {p.full_name}
                      </p>
                      {p.status !== "ACTIVE" && (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 break-words text-muted-foreground xl:mt-0">
                      {jompay ? "JomPAY" : p.bank_name || "Bank Transfer"}
                      {" · "}
                      <span className="ref">
                        {jompay
                          ? `Biller Code ${p.jompay_biller_code || "Not provided"}`
                          : maskBankAccountNumber(p.bank_account_number || "")}
                      </span>
                    </p>
                    <div className="mt-2 xl:mt-0">
                      {jompay ? (
                        <span className="text-xs text-muted-foreground">
                          Verification not required
                        </span>
                      ) : (
                        <Badge variant={verified ? "success" : "warning"}>
                          {verified ? "Verified" : "Unverified"}
                        </Badge>
                      )}
                    </div>
                    <div className="-mx-3 mt-1.5 flex flex-wrap items-center xl:mt-0 xl:justify-end">
                      <Button
                        variant={!jompay && !verified ? "link" : "ghost"}
                        className="px-3"
                        disabled={busy}
                        onClick={() => review(p)}
                      >
                        {!jompay && !verified
                          ? "Review bank details"
                          : "Details"}
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-3"
                        disabled={busy}
                        onClick={() => edit(p)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-3"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            const result =
                              await workspaceStore.dispatchDomainCommand(
                                "/api/v1/finance",
                                "payment_detail_history",
                                { id: p.id },
                                { skipRefresh: true },
                              );
                            setHistory(result.changes || []);
                            setSelected(p);
                            setDialog("history");
                          })
                        }
                      >
                        History
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <Dialog
          open={dialog === "edit"}
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {selected ? "Edit supplier" : "Add supplier"}
            </DialogTitle>
            {selected && data.payment_method !== "JOMPAY" && (
              <DialogDescription>
                New bank details must be checked again. Batches already made
                keep the old ones.
              </DialogDescription>
            )}
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run(() =>
                  workspaceStore.dispatchDomainCommand(
                    "/api/v1/iam",
                    "create_payee_profile",
                    payeePayload(data, selected),
                  ),
                )
              )
                setDialog(null);
            }}
            className="space-y-4"
          >
            {field("full_name", "Supplier name")}
            <div className="space-y-1.5">
              <Label htmlFor="supplier-payment-method">Payment method</Label>
              <Select
                id="supplier-payment-method"
                className="w-full"
                disabled={busy}
                value={data.payment_method}
                onValueChange={(nextValue) =>
                  setData({
                    ...data,
                    payment_method: nextValue as PayeePaymentMethod,
                  })
                }
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="JOMPAY">JomPAY</option>
              </Select>
            </div>
            {data.payment_method === "JOMPAY" ? (
              <>
                {field("jompay_biller_name", "Biller name")}
                {field("jompay_biller_code", "Biller Code")}
                {field("jompay_reference_1", "Reference 1")}
                {field("jompay_reference_2", "Reference 2 (optional)", false)}
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="supplier-bank">Bank</Label>
                  <Select
                    id="supplier-bank"
                    className="w-full"
                    disabled={busy}
                    required
                    value={data.bank_code}
                    onValueChange={(nextValue) =>
                      setData({ ...data, bank_code: nextValue })
                    }
                  >
                    <option value="">Choose bank</option>
                    {MALAYSIAN_BANKS.map((b) => (
                      <option key={b.swiftCode} value={b.swiftCode}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </div>
                {field("bank_account_holder_name", "Account holder name")}
                {field("bank_account_number", "Account number")}
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            {selected && (
              <Button
                type="button"
                variant="ghost"
                className="-ml-3 px-3 text-muted-foreground"
                disabled={busy}
                onClick={async () => {
                  if (
                    await run(() =>
                      iamClient.updateProfile(selected.id, {
                        status:
                          selected.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                      }),
                    )
                  )
                    setDialog(null);
                }}
              >
                {selected.status === "ACTIVE" ? "Deactivate" : "Activate"}
              </Button>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={close}
              >
                Cancel
              </Button>
              <Button type="submit" loading={busy}>
                {selected ? "Save changes" : "Add supplier"}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
        <Dialog
          open={dialog === "review"}
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <DialogHeader>
            <DialogTitle>Payment details</DialogTitle>
            <DialogDescription>{selected?.full_name}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <PayeeDetails payee={selected} />
              {selected.payment_method === "JOMPAY" ? (
                <p className="text-sm text-muted-foreground">
                  Verification not required
                </p>
              ) : (
                <>
                  {isBankDetailsVerified(selected) ? (
                    <p className="text-sm">
                      Verified
                      {selected.payment_verified_at
                        ? ` on ${formatDateTime(selected.payment_verified_at)}`
                        : ""}
                    </p>
                  ) : (
                    <>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
                        <Checkbox
                          className="size-[1.125rem]"
                          checked={checked}
                          onCheckedChange={setChecked}
                        />
                        I checked these against the supplier&apos;s documents
                      </label>
                      <p className="text-sm text-muted-foreground">
                        It does not approve claims or confirm payment.
                      </p>
                    </>
                  )}
                </>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <DialogFooter>
                <Button variant="outline" disabled={busy} onClick={close}>
                  Close
                </Button>
                {selected.payment_method !== "JOMPAY" &&
                  !isBankDetailsVerified(selected) && (
                    <Button
                      disabled={busy || !checked}
                      loading={busy}
                      onClick={async () => {
                        const ok = await run(async () => {
                          await workspaceStore.dispatchDomainCommand(
                            "/api/v1/finance",
                            "verify_payee",
                            {
                              id: selected.id,
                              payment_revision: selected.payment_revision,
                            },
                          );
                          await workspaceStore.refreshDomain("/api/v1/iam");
                        });
                        if (ok) setDialog(null);
                        else setChecked(false);
                      }}
                    >
                      Mark bank details verified
                    </Button>
                  )}
              </DialogFooter>
            </div>
          )}
        </Dialog>
        <Dialog
          open={dialog === "history"}
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <DialogHeader>
            <DialogTitle>Payment detail history</DialogTitle>
            <DialogDescription>{selected?.full_name}</DialogDescription>
          </DialogHeader>
          {!history.length && (
            <p className="text-sm text-muted-foreground">No changes yet</p>
          )}
          <ul className="divide-y divide-border">
            {history.map((change) => (
              <li key={change.id} className="space-y-3 py-4 first:pt-0">
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(change.created_at)} ·{" "}
                  {change.actor_name || "Finance"}
                </p>
                <dl className="space-y-3">
                  {change.changed_fields.map((key) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground">
                        {paymentFieldLabels[key] || key}
                      </dt>
                      <dd className="ref break-words font-medium">
                        <span className="font-normal text-muted-foreground">
                          {change.old_value[key] || "Not provided"}
                        </span>{" "}
                        → {change.new_value[key] || "Not provided"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              Close
            </Button>
          </DialogFooter>
        </Dialog>
      </div>
    </AppLayout>
  );
}
