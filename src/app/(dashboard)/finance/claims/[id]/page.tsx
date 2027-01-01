"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { AppLayout } from "@/components/layout/AppLayout";
import { ClaimDetailView } from "@/components/claims/ClaimDetailView";
import { claimsClient, workspaceStore } from "@/lib/domains";
import { Claim } from "@/lib/types/database";
import {
  ClaimLoading,
  ClaimNotFound,
} from "@/components/claims/ClaimPageState";

export default function FinanceClaimDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [claim, setClaim] = useState<Claim | null>(() =>
    id ? claimsClient.getClaimById(id) : null
  );
  const [loading, setLoading] = useState(() =>
    id ? !claimsClient.getClaimById(id) : true
  );

  useEffect(() => {
    if (!id) return;
    let active = true;
    const syncLocal = () => {
      const found = claimsClient.getClaimById(id);
      if (active && found) {
        setClaim(found);
        setLoading(false);
      }
    };
    syncLocal();
    void claimsClient.fetchClaimDetail(id).then((fetched) => {
      if (!active) return;
      if (fetched) setClaim(fetched);
      setLoading(false);
    });
    const unsub = workspaceStore.subscribeDomains(
      ["claims", "master-data", "iam"],
      syncLocal
    );
    return () => {
      active = false;
      unsub();
    };
  }, [id]);

  if (loading) {
    return (
      <AppLayout>
        <ClaimLoading />
      </AppLayout>
    );
  }

  if (!claim) {
    return (
      <AppLayout>
        <ClaimNotFound back={{ href: "/finance/claims", label: "Payments" }} />
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <ClaimDetailView claim={claim} />
    </AppLayout>
  );
}
