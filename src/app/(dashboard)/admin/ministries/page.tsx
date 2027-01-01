"use client";

import React, { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { masterDataClient, iamClient, claimsClient, workspaceStore } from "@/lib/domains";
import { Ministry as Team, Profile, Claim } from "@/lib/types/database";
import { formatCurrency } from "@/lib/utils/formatters";
import { Search } from "lucide-react";
import { showToast } from "@/lib/utils/toast";
import { cn } from "@/lib/utils/cn";

const teamRow = "xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.1fr)_16.5rem] xl:items-center xl:gap-x-8";

export default function TeamManagementPage() {
  const [ministries, setMinistries] = useState<Team[]>(masterDataClient.getMinistries());
  const [profiles, setProfiles] = useState<Profile[]>(iamClient.getProfiles());
  const [claims, setClaims] = useState<Claim[]>(claimsClient.getClaims());

  const [editingMin, setEditingMin] = useState<Team | null>(null);
  const [deletingMin, setDeletingMin] = useState<Team | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Team Leads Modal State
  const [teamLeadMin, setTeamLeadMin] = useState<Team | null>(null);
  const [selectedTeamLeadIds, setSelectedTeamLeadIds] = useState<string[]>([]);
  const [isSavingTeamLeads, setIsSavingTeamLeads] = useState(false);
  const [teamLeadSearch, setTeamLeadSearch] = useState("");

  // Budget Modal State
  const currentCalendarYear = new Date().getFullYear();
  const [budgetMin, setBudgetMin] = useState<Team | null>(null);
  const [budgetYear, setBudgetYear] = useState<number>(currentCalendarYear);
  const [budgetAmount, setBudgetAmount] = useState<string>("");
  const [budgetNotes, setBudgetNotes] = useState<string>("");
  const [isSavingBudget, setIsSavingBudget] = useState(false);

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    is_active: true,
    require_team_lead_approval: false,
    context_kind: "",
  });
  const [error, setError] = useState("");

  const refresh = () => {
    setMinistries(masterDataClient.getMinistries());
    setProfiles(iamClient.getProfiles());
    setClaims(claimsClient.getClaims());
  };

  React.useEffect(() => {
    const unsub = workspaceStore.subscribeDomains(["master-data", "iam", "claims"], () => {
      setMinistries(masterDataClient.getMinistries());
      setProfiles(iamClient.getProfiles());
      setClaims(claimsClient.getClaims());
    });
    return unsub;
  }, []);

  const profilesById = useMemo(() => {
    return new Map(profiles.map((p) => [p.id, p]));
  }, [profiles]);

  // Calculate annual spending for a ministry in a calendar year
  const getTeamSpending = (ministryId: string, year: number) => {
    const ministryClaims = claims.filter((c) => {
      if (c.ministry_id !== ministryId) return false;
      if (c.status === "REJECTED" || c.status === "CANCELLED" || c.status === "DRAFT") return false;
      if (!c.claim_date) return false;
      const claimYear = new Date(c.claim_date).getFullYear();
      return claimYear === year;
    });

    const total = ministryClaims.reduce((sum, c) => sum + (Number(c.total_amount) || 0), 0);
    return {
      claimCount: ministryClaims.length,
      totalAmount: total,
    };
  };

  const handleOpenCreate = () => {
    setFormData({
      code: "",
      name: "",
      description: "",
      is_active: true,
    require_team_lead_approval: false,
    context_kind: "",
    });
    setError("");
    setIsCreating(true);
  };

  const handleOpenEdit = (m: Team) => {
    setEditingMin(m);
    setFormData({
      code: m.code,
      name: m.name,
      description: m.description || "",
      is_active: m.is_active,
      require_team_lead_approval: m.require_team_lead_approval || false,
      context_kind: m.context_kind || "",
    });
    setError("");
  };

  const handleOpenTeamLeads = (m: Team) => {
    setTeamLeadMin(m);
    setSelectedTeamLeadIds(m.team_lead_ids || []);
    setTeamLeadSearch("");
  };

  const handleOpenBudget = (m: Team, year = currentCalendarYear) => {
    setBudgetMin(m);
    setBudgetYear(year);
    const existing = (m.budgets || []).find((b) => b.year === year);
    setBudgetAmount(existing ? String(existing.amount) : "");
    setBudgetNotes(existing?.notes || "");
  };

  const handleSave = async () => {
    try {
      if (!formData.name.trim() || !formData.code.trim()) {
        setError("Team name and code are required.");
        return;
      }
      setIsSaving(true);

      if (isCreating) {
        await masterDataClient.createMinistry({
          code: formData.code.trim().toUpperCase(),
          name: formData.name.trim(),
          description: formData.description.trim(),
          is_active: formData.is_active,
          require_team_lead_approval: formData.require_team_lead_approval,
          context_kind: (formData.context_kind || null) as Team["context_kind"],
        });
        setIsCreating(false);
        showToast.success("Team created successfully.", "Team Created");
      } else if (editingMin) {
        await masterDataClient.updateMinistry(editingMin.id, {
          code: formData.code.trim().toUpperCase(),
          name: formData.name.trim(),
          description: formData.description.trim(),
          is_active: formData.is_active,
          require_team_lead_approval: formData.require_team_lead_approval,
          context_kind: (formData.context_kind || null) as Team["context_kind"],
        });
        setEditingMin(null);
        showToast.success("Changes have been made.", "Team Updated");
      }

      refresh();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Unable to save changes.", "Save Error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTeamLeads = async () => {
    if (!teamLeadMin) return;
    try {
      setIsSavingTeamLeads(true);
      await masterDataClient.setMinistryTeamLeads(teamLeadMin.id, selectedTeamLeadIds);
      showToast.success("Team leads saved.", "Team Leads Updated");
      setTeamLeadMin(null);
      refresh();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Failed to update team leads.", "Error");
    } finally {
      setIsSavingTeamLeads(false);
    }
  };

  const handleSaveBudget = async () => {
    if (!budgetMin) return;
    const amount = parseFloat(budgetAmount);
    if (isNaN(amount) || amount < 0) {
      showToast.error("Please enter a valid budget amount (0 or greater).", "Invalid Amount");
      return;
    }
    try {
      setIsSavingBudget(true);
      await masterDataClient.setMinistryBudget(budgetMin.id, budgetYear, amount, budgetNotes.trim());
      showToast.success(`Annual budget for ${budgetYear} updated.`, "Budget Saved");
      setBudgetMin(null);
      refresh();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Failed to save budget.", "Error");
    } finally {
      setIsSavingBudget(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingMin) return;
    try {
      setIsDeleting(true);
      await masterDataClient.deleteMinistry(deletingMin.id);
      showToast.success(`Team "${deletingMin.name}" deleted successfully.`, "Team Deleted");
      setDeletingMin(null);
      refresh();
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Unable to delete team.", "Delete Error");
    } finally {
      setIsDeleting(false);
    }
  };

  const closeEditor = () => {
    setIsCreating(false);
    setEditingMin(null);
  };
  const people = profiles.filter(
    (p) =>
      p.status === "ACTIVE" &&
      !p.is_payee_only &&
      (p.full_name?.toLowerCase().includes(teamLeadSearch.toLowerCase()) ||
        p.email?.toLowerCase().includes(teamLeadSearch.toLowerCase())),
  );
  const budgetSpending = budgetMin
    ? getTeamSpending(budgetMin.id, budgetYear)
    : null;
  const budgetLeft =
    (parseFloat(budgetAmount) || 0) - (budgetSpending?.totalAmount ?? 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="Teams" back={{ href: "/admin", label: "Settings" }}>
          <Button onClick={handleOpenCreate}>Add team</Button>
        </PageHeader>

        {!ministries?.length ? (
          <EmptyState title="No teams yet" />
        ) : (
          <div>
            <div
              aria-hidden="true"
              className={`${teamRow} hidden border-b border-border pb-2.5 text-xs font-medium text-muted-foreground xl:grid`}
            >
              <span>Team</span>
              <span>Team Leads</span>
              <span>{currentCalendarYear} budget</span>
            </div>
            <ul className="divide-y divide-border">
              {ministries.map((m) => {
                const leadNames = (m.team_lead_ids || [])
                  .map((id) => profilesById.get(id)?.full_name)
                  .filter(Boolean);
                const budget = Number(
                  (m.budgets || []).find((b) => b.year === currentCalendarYear)
                    ?.amount ?? 0,
                );
                const spent = getTeamSpending(m.id, currentCalendarYear).totalAmount;
                const over = spent > budget;
                return (
                  <li
                    key={m.id}
                    className={`${teamRow} grid gap-y-3 py-4 md:grid-cols-2 md:gap-x-8 xl:py-3`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="min-w-0 break-words font-semibold">{m.name}</p>
                        {!m.is_active && <Badge variant="secondary">Inactive</Badge>}
                      </div>
                      <p className="ref text-xs text-muted-foreground">{m.code}</p>
                    </div>
                    <p className={cn("min-w-0 break-words", !leadNames.length && "text-muted-foreground")}>
                      <span className="sr-only">Team Leads: </span>
                      {leadNames.length ? leadNames.join(", ") : "No Team Lead"}
                    </p>
                    <div className="min-w-0 text-xs tabular-nums text-muted-foreground">
                      {budget > 0 && (
                        <div aria-hidden="true" className="mb-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn("h-full rounded-full", over ? "bg-destructive" : "bg-emerald-600")}
                            style={{ width: `${Math.min(100, Math.round((spent / budget) * 100))}%` }}
                          />
                        </div>
                      )}
                      <p className={cn(budget > 0 && over && "font-semibold text-destructive")}>
                        {formatCurrency(spent)} spent
                        {budget > 0 ? ` of ${formatCurrency(budget)}` : ", no budget set"}
                      </p>
                    </div>
                    <div className="-mx-3 flex flex-wrap items-center md:justify-end">
                      <Button variant="ghost" className="px-3" onClick={() => handleOpenBudget(m)}>
                        Budget
                      </Button>
                      <Button variant="ghost" className="px-3" onClick={() => handleOpenTeamLeads(m)}>
                        Team Leads
                      </Button>
                      <Button variant="ghost" className="px-3" onClick={() => handleOpenEdit(m)}>
                        Edit
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <Dialog open={!!teamLeadMin} onOpenChange={() => !isSavingTeamLeads && setTeamLeadMin(null)}>
        {teamLeadMin && (
          <>
            <DialogHeader>
              <DialogTitle>{teamLeadMin.name} Team Leads</DialogTitle>
              <DialogDescription>They can see this team&apos;s claims and budget.</DialogDescription>
            </DialogHeader>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                aria-label="Search people"
                placeholder="Search"
                value={teamLeadSearch}
                onChange={(e) => setTeamLeadSearch(e.target.value)}
                className="w-full rounded-lg border border-input bg-popover pl-10 pr-3 text-sm"
              />
            </div>
            <div className="mt-2 max-h-72 divide-y divide-border overflow-y-auto">
              {people.map((p) => (
                <label key={p.id} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2 pr-1">
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{p.full_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.email}</span>
                  </span>
                  <Checkbox
                    className="size-[1.125rem]"
                    checked={selectedTeamLeadIds.includes(p.id)}
                    onCheckedChange={(checked) =>
                      setSelectedTeamLeadIds(
                        checked
                          ? [...selectedTeamLeadIds, p.id]
                          : selectedTeamLeadIds.filter((id) => id !== p.id),
                      )
                    }
                  />
                </label>
              ))}
              {!people.length && (
                <p className="py-8 text-center text-muted-foreground">No matching people</p>
              )}
            </div>
            <DialogFooter className="items-center">
              <span className="mr-auto text-xs tabular-nums text-muted-foreground max-sm:w-full">
                {selectedTeamLeadIds.length} selected
              </span>
              <Button variant="outline" onClick={() => setTeamLeadMin(null)} disabled={isSavingTeamLeads}>
                Cancel
              </Button>
              <Button onClick={handleSaveTeamLeads} loading={isSavingTeamLeads}>
                Save Team Leads
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>

      <Dialog open={!!budgetMin} onOpenChange={() => !isSavingBudget && setBudgetMin(null)}>
        {budgetMin && budgetSpending && (
          <>
            <DialogHeader>
              <DialogTitle>{budgetMin.name} budget</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="budget-year">Year</Label>
                  <Select
                    id="budget-year"
                    value={budgetYear}
                    onValueChange={(nextValue) => {
                      const yr = parseInt(nextValue, 10);
                      handleOpenBudget(budgetMin, yr);
                    }}
                    className="w-full tabular-nums"
                  >
                    {[currentCalendarYear - 1, currentCalendarYear, currentCalendarYear + 1, currentCalendarYear + 2].map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="budget-amount">Annual budget (RM)</Label>
                  <Input
                    id="budget-amount"
                    type="number"
                    inputMode="decimal"
                    step="100"
                    min="0"
                    value={budgetAmount}
                    onChange={(e) => setBudgetAmount(e.target.value)}
                    className="tabular-nums"
                    required
                  />
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <dt className="text-xs text-muted-foreground">
                    Spent, {budgetSpending.claimCount} {budgetSpending.claimCount === 1 ? "claim" : "claims"}
                  </dt>
                  <dd className="font-semibold">{formatCurrency(budgetSpending.totalAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{budgetLeft < 0 ? "Over" : "Left"}</dt>
                  <dd className={cn("font-semibold", budgetLeft < 0 && "text-destructive")}>
                    {formatCurrency(Math.abs(budgetLeft))}
                  </dd>
                </div>
              </dl>
              <div className="space-y-1.5">
                <Label htmlFor="budget-notes">Notes (optional)</Label>
                <Textarea
                  id="budget-notes"
                  rows={2}
                  value={budgetNotes}
                  onChange={(e) => setBudgetNotes(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setBudgetMin(null)} disabled={isSavingBudget}>
                Cancel
              </Button>
              <Button onClick={handleSaveBudget} loading={isSavingBudget}>
                Save budget
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>

      <Dialog open={isCreating || !!editingMin} onOpenChange={closeEditor}>
        {(isCreating || editingMin) && (
          <>
            <DialogHeader>
              <DialogTitle>{isCreating ? "Add team" : `Edit ${editingMin?.name}`}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="team-name">Team name</Label>
                  <Input
                    id="team-name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="team-code">Code</Label>
                  <Input
                    id="team-code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="ref"
                    placeholder="YOUTH"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="team-description">Description (optional)</Label>
                <Textarea
                  id="team-description"
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="team-context">Required on this team&apos;s claims</Label>
                <Select
                  id="team-context"
                  className="w-full"
                  value={formData.context_kind}
                  onValueChange={(context_kind) => setFormData({ ...formData, context_kind })}
                >
                  <option value="">Nothing extra (event is optional)</option>
                  <option value="SPEAKER">Speaker name</option>
                  <option value="EVENT">Event name</option>
                  <option value="MISSION">Mission / outreach name</option>
                  <option value="MEETING">Meeting / conference name</option>
                </Select>
              </div>
              <div>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                  <Checkbox
                    className="mt-0.5 size-[1.125rem]"
                    checked={formData.require_team_lead_approval}
                    onCheckedChange={(checked) => setFormData({ ...formData, require_team_lead_approval: checked })}
                  />
                  <span>
                    <span className="block font-medium">Team Lead must approve claims</span>
                    <span className="block text-xs text-muted-foreground">
                      Needs an active Team Lead. Their own claims go straight to Finance.
                    </span>
                  </span>
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <Checkbox
                    className="size-[1.125rem]"
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                  <span className="font-medium">Show on claim forms</span>
                </label>
              </div>
              {editingMin && (
                <Button
                  variant="ghost"
                  className="-ml-3 px-3 text-destructive"
                  disabled={isSaving}
                  onClick={() => {
                    setDeletingMin(editingMin);
                    setEditingMin(null);
                  }}
                >
                  Delete team
                </Button>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeEditor} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleSave} loading={isSaving}>
                {isCreating ? "Add team" : "Save changes"}
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>

      <Dialog open={!!deletingMin} onOpenChange={() => !isDeleting && setDeletingMin(null)}>
        {deletingMin && (
          <>
            <DialogHeader>
              <DialogTitle>Delete {deletingMin.name}?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              New claims can&apos;t use this team. This can&apos;t be undone.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeletingMin(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleConfirmDelete} loading={isDeleting}>
                Delete
              </Button>
            </DialogFooter>
          </>
        )}
      </Dialog>
    </AppLayout>
  );
}
