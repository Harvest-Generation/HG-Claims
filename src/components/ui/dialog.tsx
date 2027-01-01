"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface DialogProps {
  open: boolean;
  /** Leave out for a dialog that must be completed. */
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  const panel = React.useRef<HTMLDivElement>(null);
  const close = React.useRef(onOpenChange);
  close.current = onOpenChange;
  const titleId = React.useId();
  // Stay mounted just long enough to leave the way it came in.
  const [present, setPresent] = React.useState(open);
  const content = React.useRef(children);
  if (open) content.current = children;
  React.useEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    const timer = setTimeout(() => setPresent(false), 180);
    return () => clearTimeout(timer);
  }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        (event.target instanceof Element && event.target.closest("[data-themed-select-content]"))
      ) return;
      if (event.key === "Escape") close.current?.(false);
      if (event.key !== "Tab") return;
      const elements = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') || []).filter(element => element.tabIndex >= 0 && element.getClientRects().length);
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first) { event.preventDefault(); return; }
      const focusOutsideControls = document.activeElement === panel.current || !panel.current?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || focusOutsideControls)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusOutsideControls)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", keydown); previous?.focus(); };
  }, [open]);
  if (!open && !present) return null;
  const state = open ? "open" : "closed";

  return (
    <div
      aria-hidden={open ? undefined : true}
      className={cn("fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4", !open && "pointer-events-none")}
    >
      <div
        data-state={state}
        className="scrim fixed inset-0 bg-zinc-950/40"
        onClick={() => onOpenChange?.(false)}
      />
      <div ref={panel} data-state={state} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} className="sheet relative z-50 max-h-[calc(100svh-2.5rem)] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-card-foreground shadow-2xl sm:max-h-[88svh] sm:max-w-lg sm:rounded-2xl sm:p-6">
        {onOpenChange && (
          <button
            type="button"
            onClick={() => onOpenChange?.(false)}
            className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </button>
        )}
        <DialogTitleContext.Provider value={titleId}>{open ? children : content.current}</DialogTitleContext.Provider>
      </div>
    </div>
  );
}

const DialogTitleContext = React.createContext<string | undefined>(undefined);

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col space-y-1.5 text-left mb-4", className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const id = React.useContext(DialogTitleContext);
  return <h2 id={id} className={cn("section-title pr-12 text-foreground", className)} {...props} />;
}

export function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-6 flex flex-wrap justify-end gap-2 max-sm:[&>button]:flex-1", className)} {...props} />;
}
