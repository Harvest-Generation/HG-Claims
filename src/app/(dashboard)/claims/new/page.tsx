"use client";

import React from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ClaimForm } from "@/components/claims/ClaimForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { useAuth } from "@/lib/auth/context";

export default function NewClaimPage() {
  const { canCreateClaim } = useAuth();
  return (
    <AppLayout>
      {canCreateClaim() ? (
        <ClaimForm />
      ) : (
        <div role="alert">
          <PageHeader
            title="Your account isn't active"
            back={{ href: "/dashboard", label: "Home" }}
          />
        </div>
      )}
    </AppLayout>
  );
}
