"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X, type LucideIcon } from "lucide-react";
import { ToastItem, ToastType } from "@/lib/utils/toast";

function WorkspaceFeedbackInner() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const pathname = usePathname();

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: ToastItem) => {
    setToasts((prev) => [...prev.filter((t) => t.id !== toast.id), toast]);

    if (toast.duration && toast.duration > 0) {
      setTimeout(() => {
        removeToast(toast.id);
      }, toast.duration);
    }
  }, [removeToast]);

  // Check for flash toasts on route changes or mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const flash = sessionStorage.getItem("nlcc_flash_toast");
      if (flash) {
        sessionStorage.removeItem("nlcc_flash_toast");
        const parsed = JSON.parse(flash);
        addToast({
          id: Math.random().toString(36).substring(2, 9),
          type: parsed.type || "success",
          title: parsed.title,
          message: parsed.message,
          duration: parsed.duration || 4500,
        });
      }
    } catch {}
  }, [pathname, addToast]);

  // Event listeners
  useEffect(() => {
    const handleCustomToast = (event: Event) => {
      const customEvent = event as CustomEvent<ToastItem>;
      if (customEvent.detail) {
        addToast(customEvent.detail);
      }
    };

    const handleSuccess = (event: Event) => {
      const detail = (event as CustomEvent<string | { title?: string; message: string }>).detail;
      const message = typeof detail === "string" ? detail : detail.message;
      const title = typeof detail === "string" ? "Success" : (detail.title || "Success");
      addToast({
        id: Math.random().toString(36).substring(2, 9),
        type: "success",
        title,
        message,
        duration: 4000,
      });
    };

    const handleError = (event: Event) => {
      const detail = (event as CustomEvent<string | { title?: string; message: string }>).detail;
      const message = typeof detail === "string" ? detail : detail.message;
      const title = typeof detail === "string" ? "Error" : (detail.title || "Error");
      addToast({
        id: Math.random().toString(36).substring(2, 9),
        type: "error",
        title,
        message,
        duration: 5000,
      });
    };

    window.addEventListener("workspace-toast", handleCustomToast);
    window.addEventListener("workspace-success", handleSuccess);
    window.addEventListener("workspace-error", handleError);

    return () => {
      window.removeEventListener("workspace-toast", handleCustomToast);
      window.removeEventListener("workspace-success", handleSuccess);
      window.removeEventListener("workspace-error", handleError);
    };
  }, [addToast]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top,0px))] z-[99999] flex flex-col gap-2 sm:left-auto sm:right-5 sm:top-5 sm:w-96"
    >
      {toasts.map((toast) => (
        <ToastCard
          key={toast.id}
          toast={toast}
          onDismiss={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}

const TOAST_ICONS: Record<ToastType, { icon: LucideIcon; className: string }> = {
  success: { icon: CheckCircle2, className: "text-emerald-600" },
  warning: { icon: AlertTriangle, className: "text-primary" },
  error: { icon: AlertCircle, className: "text-destructive" },
  info: { icon: Info, className: "text-blue-600" },
};

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: () => void;
}) {
  const { icon: Icon, className } = TOAST_ICONS[toast.type] ?? TOAST_ICONS.info;
  return (
    <div
      role="status"
      className="pop pointer-events-auto flex origin-top items-start gap-3 rounded-2xl bg-popover py-3 pl-4 pr-2 shadow-xl sm:origin-top-right"
    >
      <Icon aria-hidden="true" className={`mt-2.5 size-5 shrink-0 ${className}`} />
      <div className="min-w-0 flex-1 self-center text-sm">
        {toast.title && <p className="font-semibold">{toast.title}</p>}
        <p className="break-words">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Dismiss"
      >
        <X aria-hidden="true" className="size-[1.125rem]" />
      </button>
    </div>
  );
}

export function WorkspaceFeedback() {
  return (
    <Suspense fallback={null}>
      <WorkspaceFeedbackInner />
    </Suspense>
  );
}
