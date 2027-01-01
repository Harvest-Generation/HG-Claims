import {
  BarChart3,
  Bell,
  Check,
  CreditCard,
  FileText,
  House,
  RefreshCw,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  /** Other paths that belong to this item. */
  match?: string[];
}

interface NavInput {
  isFinance: boolean;
  isAuditor: boolean;
  isApprover: boolean;
  isAdmin: boolean;
  counts: { approvals: number; toPay: number; unread: number };
}

export function getNavigation({
  isFinance,
  isAuditor,
  isApprover,
  isAdmin,
  counts,
}: NavInput) {
  const main: NavItem[] = [
    { href: "/dashboard", label: "Home", icon: House },
    { href: "/claims", label: "My claims", icon: FileText },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      count: counts.unread,
    },
  ];
  const work: NavItem[] = [];
  if (isApprover)
    work.push({
      href: "/approvals",
      label: "To approve",
      icon: Check,
      count: counts.approvals,
    });
  if (isFinance || isAuditor)
    work.push(
      {
        href: "/finance/claims",
        label: "Payments",
        icon: CreditCard,
        count: isFinance ? counts.toPay : undefined,
        match: ["/finance/batches"],
      },
      { href: "/finance/recurring", label: "Recurring", icon: RefreshCw },
      {
        href: "/finance/reports",
        label: "Reports",
        icon: BarChart3,
        match: ["/finance"],
      },
    );
  if (isAdmin) work.push({ href: "/admin", label: "Settings", icon: Settings });
  return { main, work };
}

export function isNavItemActive(item: NavItem, pathname: string) {
  const within = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  if (within(item.href)) return true;
  // "/finance" alone is the overview; its children belong to other items.
  return (item.match ?? []).some((href) =>
    href === "/finance" ? pathname === href : within(href),
  );
}
