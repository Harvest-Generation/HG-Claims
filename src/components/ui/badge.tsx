import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center whitespace-nowrap rounded-sm px-2.5 py-1 text-xs font-medium leading-tight",
  {
    variants: {
      variant: {
        default: "bg-foreground text-card",
        secondary: "bg-muted text-zinc-600",
        destructive: "bg-red-100 text-red-700",
        outline: "border border-border text-foreground",
        success: "bg-emerald-100 text-emerald-700",
        warning: "bg-amber-100 text-amber-800",
        info: "bg-blue-100 text-blue-700",
        purple: "bg-blue-100 text-blue-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
