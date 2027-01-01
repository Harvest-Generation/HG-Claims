"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { canUserApproveClaim } from "@/lib/auth/permissions";
import {
  claimsClient,
  notificationClient,
  workspaceStore,
} from "@/lib/domains";

/** What is waiting for this person, shown beside menu items. */
export function useWorkspaceCounts() {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ approvals: 0, toPay: 0, unread: 0 });

  useEffect(() => {
    if (!user) return;
    const sync = () => {
      const claims = claimsClient.getClaims(user);
      setCounts({
        approvals: claims.filter((c) => canUserApproveClaim(user, c)).length,
        toPay: claims.filter((c) => c.status === "APPROVED_FOR_PAYMENT").length,
        unread: notificationClient
          .getNotifications(user.id)
          .filter((n) => !n.is_read).length,
      });
    };
    sync();
    return workspaceStore.subscribeDomains(
      ["claims", "notifications", "master-data", "iam"],
      sync,
    );
  }, [user]);

  return counts;
}
