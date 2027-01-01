import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";

const PAGES: { href: string; label: string; detail?: string }[] = [
  { href: "/admin/suppliers", label: "Suppliers" },
  { href: "/admin/users", label: "People", detail: "Roles and invitations" },
  { href: "/admin/ministries", label: "Teams", detail: "Leads and budgets" },
  { href: "/admin/categories", label: "Expense classifications" },
  {
    href: "/admin/dropdowns",
    label: "Dropdown lists",
    detail: "Events, missions, meetings and speakers",
  },
  { href: "/admin/settings", label: "Form settings" },
  { href: "/admin/audit", label: "Audit log" },
];

export default function AdminOverviewPage() {
  return (
    <AppLayout>
      <div>
        <div className="space-y-4">
          <PageHeader title="Settings" />
          <ul className="divide-y divide-border">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  className="row-link flex min-h-16 items-center justify-between gap-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{page.label}</span>
                    {page.detail && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {page.detail}
                      </span>
                    )}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-5 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppLayout>
  );
}
