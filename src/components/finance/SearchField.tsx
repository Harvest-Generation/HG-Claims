import React from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface SearchFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SearchField({
  id,
  label,
  value,
  onChange,
  className,
}: SearchFieldProps) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-muted-foreground"
      />
      <input
        id={id}
        type="search"
        aria-label={label}
        placeholder="Search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-input bg-popover pl-10 pr-3 text-sm"
      />
    </div>
  );
}
