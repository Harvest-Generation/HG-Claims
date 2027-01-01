import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { buttonVariants } from "@/components/ui/button";

export function AccountRecovery() {
  return (
    <AuthShell>
        <h1 className="page-title">Account access</h1>
        <Link
          href="/forgot-password"
          className={buttonVariants({ size: "lg", className: "mt-8 w-full" })}
        >
          Reset password
        </Link>
        <Link
          href="/login"
          className="mt-4 inline-flex min-h-11 items-center rounded font-medium text-muted-foreground hover:text-foreground"
        >
          Back to sign in
        </Link>
    </AuthShell>
  );
}
