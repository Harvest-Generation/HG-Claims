"use client";
import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { workspaceStore } from "@/lib/domains";
import { CONTEXT_LABELS } from "@/lib/claims-v2";
import type { DirectoryKind, ManagedClaimValue } from "@/lib/types/database";

export default function DropdownsPage() {
  const [values, setValues] = useState(
    workspaceStore.getState().managedClaimValues,
  );
  const [kind, setKind] = useState<DirectoryKind>("EVENT");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<ManagedClaimValue | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [claims, setClaims] = useState(workspaceStore.getState().claims);
  useEffect(
    () =>
      workspaceStore.subscribeDomains(["master-data", "claims"], () => {
        setValues(workspaceStore.getState().managedClaimValues);
        setClaims(workspaceStore.getState().claims);
      }),
    [],
  );
  const custom = Array.from(
    new Map(
      claims
        .filter((c) => c.context_kind && !c.context_value_id && c.context_name)
        .map((c) => [
          `${c.context_kind}:${c.context_name?.trim().toLowerCase()}`,
          { kind: c.context_kind!, name: c.context_name! },
        ]),
    ).values(),
  ).filter(
    (c) =>
      !values.some(
        (v) =>
          v.kind === c.kind &&
          v.name.trim().toLowerCase() === c.name.trim().toLowerCase(),
      ),
  );
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await workspaceStore.dispatchDomainCommand(
        "/api/v1/master-data",
        "master_save",
        {
          table: "claim_dropdown_values",
          id: editing?.id,
          data: { kind, name, is_active: true },
        },
      );
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  function openEditor(value: ManagedClaimValue | null, suggestedName = "") {
    setEditing(value);
    setName(value?.name ?? suggestedName);
    setError("");
    setOpen(true);
  }
  function close() {
    if (busy) return;
    setOpen(false);
    setError("");
  }
  async function toggle(v: ManagedClaimValue) {
    setError("");
    try {
      await workspaceStore.dispatchDomainCommand(
        "/api/v1/master-data",
        "master_save",
        {
          table: "claim_dropdown_values",
          id: v.id,
          data: { kind: v.kind, name: v.name, is_active: !v.is_active },
        },
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    }
  }
  const listed = values.filter((v) => v.kind === kind);
  return (
    <AppLayout>
      <div>
        <div className="space-y-6">
          <PageHeader
            title="Dropdown lists"
            back={{ href: "/admin", label: "Settings" }}
          >
            <Button onClick={() => openEditor(null)}>Add name</Button>
          </PageHeader>
          <div>
            <Select
              aria-label="List"
              className="w-full sm:w-80"
              value={kind}
              onValueChange={(nextValue) => setKind(nextValue as DirectoryKind)}
            >
              {Object.entries(CONTEXT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
          {!open && error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {listed.length ? (
            <ul className="divide-y divide-border">
              {listed.map((v) => (
                <li
                  key={v.id}
                  className="flex min-h-14 items-center justify-between gap-3 py-1.5"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-0 break-words font-medium">
                      {v.name}
                    </span>
                    {!v.is_active && <Badge variant="secondary">Inactive</Badge>}
                  </span>
                  <div className="table-actions -mr-3">
                    <Button
                      variant="ghost"
                      className="px-3"
                      onClick={() => openEditor(v)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-w-[6.5rem] justify-end px-3 font-medium text-muted-foreground"
                      onClick={() => void toggle(v)}
                    >
                      {v.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No names in this list yet" />
          )}
          {custom.length > 0 && (
            <section aria-labelledby="other-names" className="pt-4">
              <h2 id="other-names" className="section-title mb-2">
                Names submitted as Other
              </h2>
              <ul className="divide-y divide-border">
                {custom.map((v) => (
                  <li
                    key={`${v.kind}:${v.name}`}
                    className="flex min-h-14 items-center justify-between gap-3 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-medium">
                        {v.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {CONTEXT_LABELS[v.kind]}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      className="-mr-3 shrink-0 px-3"
                      onClick={() => {
                        setKind(v.kind);
                        openEditor(null, v.name);
                      }}
                    >
                      Add to list
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (!next) close();
          }}
        >
          <DialogHeader>
            <DialogTitle>{editing ? "Edit name" : "Add name"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dropdown-name">{CONTEXT_LABELS[kind]}</Label>
              <Input
                id="dropdown-name"
                value={name}
                maxLength={200}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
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
                {editing ? "Save changes" : "Add name"}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      </div>
    </AppLayout>
  );
}
