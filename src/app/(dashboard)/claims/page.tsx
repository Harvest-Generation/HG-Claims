"use client";

import { Select } from "@/components/ui/select";
import React, {
  useState,
  useEffect,
  useMemo,
  useDeferredValue,
  Suspense,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Trash2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { ClaimLink } from "@/components/claims/ClaimLink";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ClaimStatusBadge } from "@/components/claims/ClaimStatusBadge";
import { MobileClaimList } from "@/components/claims/MobileClaimList";
import { useAuth } from "@/lib/auth/context";
import { claimsClient, workspaceStore } from "@/lib/domains";
import { Claim, ClaimStatus } from "@/lib/types/database";
import {
  claimStatusGroup,
  formatCurrency,
  formatDate,
  type ClaimStatusGroup,
} from "@/lib/utils/formatters";
import { generateClaimsCsv, downloadCsv } from "@/lib/utils/export-csv";
import { showToast } from "@/lib/utils/toast";

type Filter = "all" | ClaimStatusGroup;

const FILTERS: { value: Filter; label: string; short?: string }[] = [
  { value: "all", label: "All" },
  { value: "fix", label: "Needs a fix", short: "Fix" },
  { value: "submitted", label: "Submitted" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

/** Links elsewhere use database statuses; each one opens its matching filter. */
function filterFromParam(status: string | null): Filter {
  if (!status || status === "ALL") return "all";
  if (status === "IN_REVIEW") return "submitted";
  return claimStatusGroup(status as ClaimStatus);
}

function ClaimsContent() {
  const { user, canCreateClaim } = useAuth();
  const searchParams = useSearchParams();
  const initialStatus = filterFromParam(searchParams.get("status"));
  const initialSearch = searchParams.get("search") || "";

  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<Filter>(initialStatus);
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState<
    "newest" | "oldest" | "amount-high" | "amount-low"
  >("newest");
  const [page, setPage] = useState(1);
  const [deletingClaim, setDeletingClaim] = useState<Claim | null>(null);
  const [isDeletingClaim, setIsDeletingClaim] = useState(false);

  useEffect(() => {
    setSearch(initialSearch);
    setSelectedStatus(initialStatus);
  }, [initialSearch, initialStatus]);

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      setClaims(
        claimsClient
          .getClaims(user)
          .filter(
            (claim) =>
              claim.submitted_by_user_id === user.id ||
              claim.claimant_id === user.id,
          ),
      );
    };
    sync();
    return workspaceStore.subscribeDomains(
      ["claims", "master-data", "iam"],
      sync,
    );
  }, [user]);

  const deferredSearch = useDeferredValue(search);

  const handleConfirmDelete = async () => {
    if (!deletingClaim) return;
    try {
      setIsDeletingClaim(true);
      await claimsClient.deleteClaim(deletingClaim.id);
      if (user) {
        setClaims(
          claimsClient
            .getClaims(user)
            .filter(
              (claim) =>
                claim.submitted_by_user_id === user.id ||
                claim.claimant_id === user.id,
            ),
        );
      }
      showToast.success("Claim deleted successfully.", "Claim Deleted");
      setDeletingClaim(null);
    } catch (err: any) {
      showToast.error(err.message || "Failed to delete claim", "Delete Error");
    } finally {
      setIsDeletingClaim(false);
    }
  };

  const filteredClaims = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return claims.filter((c) => {
      const group = claimStatusGroup(c.status);
      // Drafts have not been sent, so they only appear behind their own link.
      if (selectedStatus === "all" ? group === "draft" && !q : group !== selectedStatus)
        return false;
      if (q) {
        return (
          (c.claim_number && c.claim_number.toLowerCase().includes(q)) ||
          (c.claimant_name && c.claimant_name.toLowerCase().includes(q)) ||
          (c.claimant?.full_name &&
            c.claimant.full_name.toLowerCase().includes(q)) ||
          (c.submitted_by?.full_name &&
            c.submitted_by.full_name.toLowerCase().includes(q)) ||
          c.purpose.toLowerCase().includes(q) ||
          (c.ministry?.name && c.ministry.name.toLowerCase().includes(q)) ||
          (c.disbursement_voucher &&
            c.disbursement_voucher.toLowerCase().includes(q)) ||
          (c.batch_number && c.batch_number.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [claims, selectedStatus, deferredSearch]);

  useEffect(() => {
    setPage(1);
  }, [selectedStatus, deferredSearch, sort]);

  const sortedClaims = useMemo(
    () =>
      [...filteredClaims].sort((a, b) => {
        if (sort === "amount-high")
          return Number(b.total_amount) - Number(a.total_amount);
        if (sort === "amount-low")
          return Number(a.total_amount) - Number(b.total_amount);
        const dateA = a.submitted_at || a.created_at;
        const dateB = b.submitted_at || b.created_at;
        return sort === "oldest"
          ? dateA.localeCompare(dateB)
          : dateB.localeCompare(dateA);
      }),
    [filteredClaims, sort],
  );
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(sortedClaims.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleClaims = sortedClaims.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const handleExport = () => {
    const csv = generateClaimsCsv(sortedClaims);
    downloadCsv(
      `claims_export_${new Date().toISOString().split("T")[0]}.csv`,
      csv,
    );
  };

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: 0,
      draft: 0,
      submitted: 0,
      fix: 0,
      approved: 0,
      rejected: 0,
    };
    for (const claim of claims) {
      const group = claimStatusGroup(claim.status);
      result[group]++;
      if (group !== "draft") result.all++;
    }
    return result;
  }, [claims]);

  const showingDrafts = selectedStatus === "draft";

  return (
    <div className="claim-page space-y-6">
      <PageHeader title={showingDrafts ? "Drafts" : "My claims"}>
        {(counts.draft > 0 || showingDrafts) && (
          <Button
            variant="link"
            className="px-2"
            onClick={() => setSelectedStatus(showingDrafts ? "all" : "draft")}
          >
            {showingDrafts ? "All claims" : `Drafts (${counts.draft})`}
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={handleExport}
          className="max-sm:hidden"
          disabled={!sortedClaims.length}
        >
          Export CSV
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        {!showingDrafts && (
          <div
            role="group"
            aria-label="Filter claims"
            className="grid grid-cols-[5fr_5fr_10.5fr_10fr_9.5fr] rounded-xl bg-muted p-[3px] lg:flex lg:gap-2 lg:bg-transparent lg:p-0"
          >
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={selectedStatus === filter.value}
                aria-label={`${filter.label}, ${counts[filter.value]}`}
                onClick={() => setSelectedStatus(filter.value)}
                className="whitespace-nowrap rounded-lg text-xs font-semibold transition-colors aria-pressed:bg-card aria-pressed:shadow-sm lg:rounded-full lg:bg-muted lg:px-4 lg:text-sm lg:font-medium lg:hover:bg-zinc-200 lg:aria-pressed:bg-foreground lg:aria-pressed:text-card"
              >
                <span className="lg:hidden">{filter.short ?? filter.label}</span>
                <span className="hidden lg:inline">
                  {filter.label}{" "}
                  <span className="tabular-nums">{counts[filter.value]}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 xl:ml-auto">
          <div className="relative min-w-0 flex-1 xl:w-56">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="claims-search"
              type="search"
              aria-label="Filter my claims"
              placeholder="Search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-lg border border-input bg-popover pl-10 pr-3 text-sm"
            />
          </div>
          <Select
            id="claims-sort"
            aria-label="Sort claims"
            value={sort}
            onValueChange={(nextValue) => setSort(nextValue as typeof sort)}
            className="w-[9.5rem] shrink-0"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="amount-high">Highest amount</option>
            <option value="amount-low">Lowest amount</option>
          </Select>
        </div>
      </div>

      {filteredClaims.length === 0 ? (
        <EmptyState title={claims.length ? "No matching claims" : "No claims yet"}>
          {search || selectedStatus !== "all" ? (
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setSelectedStatus("all");
              }}
            >
              Clear filters
            </Button>
          ) : (
            canCreateClaim() && (
              <ClaimLink href="/claims/new" variant="default">
                Submit Claim
              </ClaimLink>
            )
          )}
        </EmptyState>
      ) : (
        <>
          <MobileClaimList claims={visibleClaims} onDelete={setDeletingClaim} />
          <table className="data-table hidden table-fixed xl:table">
            <thead>
              <tr>
                <th scope="col">Claim</th>
                <th scope="col" className="w-[19%]">
                  Pay to
                </th>
                <th scope="col" className="w-[9%]">
                  Date
                </th>
                <th scope="col" className="w-[13%]">
                  Status
                </th>
                <th scope="col" className="w-[14%] text-right">
                  Amount
                </th>
                {showingDrafts && (
                  <th scope="col" className="w-14">
                    <span className="sr-only">Delete</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleClaims.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link
                      href={`/claims/${c.id}`}
                      className="block truncate rounded font-semibold hover:text-primary hover:underline"
                    >
                      {c.purpose || "No details yet"}
                    </Link>
                    <span className="ref mt-0.5 block truncate text-xs text-muted-foreground">
                      {[c.claim_number, c.ministry?.name]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </td>
                  <td>{c.claimant_name || c.claimant?.full_name || "-"}</td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDate(c.claim_date, "d MMM")}
                  </td>
                  <td>
                    <ClaimStatusBadge status={c.status} />
                  </td>
                  <td className="text-right font-semibold tabular-nums">
                    {formatCurrency(c.total_amount)}
                  </td>
                  {showingDrafts && (
                    <td className="text-right">
                      {!c.recurring_schedule_id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingClaim(c)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${c.claim_number || "draft claim"}`}
                        >
                          <Trash2 className="size-[1.125rem]" />
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {pageCount > 1 && (
        <nav
          aria-label="Claims pages"
          className="flex items-center justify-between gap-3 text-sm text-muted-foreground"
        >
          <span>
            Page {currentPage} of {pageCount}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      {/* Delete Claim Confirmation Dialog */}
      <Dialog
        open={!!deletingClaim}
        onOpenChange={(open) =>
          !open && !isDeletingClaim && setDeletingClaim(null)
        }
      >
        <DialogHeader>
          <DialogTitle>
            Delete {deletingClaim?.claim_number || "this draft"}?
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">This can&apos;t be undone.</p>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setDeletingClaim(null)}
            disabled={isDeletingClaim}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmDelete}
            loading={isDeletingClaim}
            variant="destructive"
          >
            Delete
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}

export default function MyClaimsPage() {
  return (
    <AppLayout>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading...</p>
        }
      >
        <ClaimsContent />
      </Suspense>
    </AppLayout>
  );
}
