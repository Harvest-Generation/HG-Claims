import React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface PageHeaderProps {
  title: React.ReactNode;
  /** One short fact, such as a count. Never an explanation of the page. */
  detail?: React.ReactNode;
  back?: { href: string; label: string };
  /** Page actions. On phones they wrap under the title. */
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  detail,
  back,
  children,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn("space-y-1", className)}>
      {back && (
        <Link
          href={back.href}
          className="-ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {detail && (
            <p className="mt-1.5 text-sm text-muted-foreground">{detail}</p>
          )}
        </div>
        {children && (
          <div className="flex flex-wrap items-center gap-2">{children}</div>
        )}
      </div>
    </header>
  );
}
