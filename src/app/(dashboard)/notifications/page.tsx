"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/context";
import { notificationClient, workspaceStore } from "@/lib/domains";
import { Notification } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils/formatters";

export default function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isMarking, setIsMarking] = useState(false);

  const loadNotifs = () => {
    if (!user) return;
    setNotifications(notificationClient.getNotifications(user.id));
  };

  useEffect(() => {
    if (!user) return;
    loadNotifs();
    return workspaceStore.subscribeDomains(["notifications"], loadNotifs);
  }, [user]);

  const handleMarkAll = async () => {
    try {
      if (!user) return;
      setIsMarking(true);
      await notificationClient.markAllNotificationsAsRead(user.id);
      loadNotifs();
    } catch (error) {
      window.dispatchEvent(
        new CustomEvent("workspace-error", {
          detail: error instanceof Error ? error.message : "Unable to save changes.",
        })
      );
    } finally {
      setIsMarking(false);
    }
  };

  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <AppLayout>
      <div>
        <div className="space-y-6">
        <PageHeader title="Notifications">
          {hasUnread && (
            <Button
              variant="secondary"
              onClick={handleMarkAll}
              loading={isMarking}
              disabled={isMarking}
            >
              Mark all as read
            </Button>
          )}
        </PageHeader>

        {notifications.length === 0 ? (
          <EmptyState title="Nothing new" />
        ) : (
          <ul className="divide-y divide-border">
            {notifications.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.link || "#"}
                  className="row-link flex items-start gap-3 py-4"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-[0.4375rem] size-2 shrink-0 rounded-full ${
                      n.is_read ? "bg-transparent" : "bg-primary"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block ${n.is_read ? "font-medium" : "font-semibold"}`}
                    >
                      {n.title}
                      {!n.is_read && <span className="sr-only"> (unread)</span>}
                    </span>
                    <span className="block break-words">{n.message}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {formatDateTime(n.created_at)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        </div>
      </div>
    </AppLayout>
  );
}
