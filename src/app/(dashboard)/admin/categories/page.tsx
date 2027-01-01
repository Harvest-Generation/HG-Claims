"use client";
import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { masterDataClient, workspaceStore } from "@/lib/domains";
import type { ExpenseCategory } from "@/lib/types/database";

export default function CategoriesPage() {
  const [categories, setCategories] = useState(
    masterDataClient.getCategories(),
  );
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () =>
      workspaceStore.subscribeDomains(["master-data"], () =>
        setCategories(masterDataClient.getCategories()),
      ),
    [],
  );

  function openEditor(category: ExpenseCategory | null) {
    setEditing(category);
    setName(category?.name ?? "");
    setError("");
    setOpen(true);
  }

  function close() {
    if (busy) return;
    setOpen(false);
    setError("");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing)
        await masterDataClient.updateCategory(editing.id, {
          name: name.trim(),
        });
      else
        await masterDataClient.createCategory({
          code: `V2_CUSTOM_${crypto.randomUUID()}`,
          name: name.trim(),
          display_order: categories.length + 1,
          is_active: true,
        });
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(category: ExpenseCategory) {
    setError("");
    try {
      await masterDataClient.updateCategory(category.id, {
        is_active: !category.is_active,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update.");
    }
  }

  return (
    <AppLayout>
      <div>
        <div className="space-y-6">
          <PageHeader
            title="Expense classifications"
            back={{ href: "/admin", label: "Settings" }}
          >
            <Button onClick={() => openEditor(null)}>Add classification</Button>
          </PageHeader>
          {!open && error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {categories.length ? (
            <ul className="divide-y divide-border">
              {categories.map((c) => (
                <li
                  key={c.id}
                  className="flex min-h-14 items-center justify-between gap-3 py-1.5"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="break-words font-medium">{c.name}</span>
                    {!c.is_active && <Badge variant="secondary">Inactive</Badge>}
                  </span>
                  <div className="table-actions -mr-3">
                    <Button
                      variant="ghost"
                      className="px-3"
                      onClick={() => openEditor(c)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-w-[6.5rem] justify-end px-3 font-medium text-muted-foreground"
                      onClick={() => void toggle(c)}
                    >
                      {c.is_active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No classifications yet" />
          )}
        </div>

        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (!next) close();
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit classification" : "Add classification"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="classification-name">Classification name</Label>
              <Input
                id="classification-name"
                value={name}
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
                {editing ? "Save changes" : "Add classification"}
              </Button>
            </DialogFooter>
          </form>
        </Dialog>
      </div>
    </AppLayout>
  );
}
