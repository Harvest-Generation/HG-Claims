"use client";

import { formatRole } from "@/lib/auth/roles";
import React, { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ClaimComment, Profile } from "@/lib/types/database";
import { formatDateTime } from "@/lib/utils/formatters";

interface ClaimCommentsProps {
  comments: ClaimComment[];
  currentUser: Profile | null;
  onAddComment: (content: string, visibility: "PUBLIC_WORKFLOW" | "FINANCE_INTERNAL") => Promise<void> | void;
  canAddInternalNote?: boolean;
}

export function ClaimComments({
  comments,
  currentUser,
  onAddComment,
  canAddInternalNote = false,
}: ClaimCommentsProps) {
  const [content, setContent] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter comments based on user role
  const visibleComments = (comments || []).filter(c => {
    if (c.visibility === "PUBLIC_WORKFLOW") return true;
    if (c.visibility === "FINANCE_INTERNAL") {
      return currentUser?.roles?.includes("FINANCE") || currentUser?.roles?.includes("FINANCE_OFFICER") || currentUser?.roles?.includes("SYSTEM_ADMIN");
    }
    return false;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;

    try {
      setIsSubmitting(true);
      await onAddComment(
        content.trim(),
        isInternal ? "FINANCE_INTERNAL" : "PUBLIC_WORKFLOW"
      );
      setContent("");
      setIsInternal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {visibleComments.length === 0 ? (
        <p className="text-muted-foreground">No comments yet</p>
      ) : (
        <ul className="divide-y divide-border">
          {visibleComments.map((c) => (
            <li key={c.id} className="py-4 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">
                  {c.author?.full_name || "User"}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatRole(c.author_role)} · {formatDateTime(c.created_at)}
                </span>
                {c.visibility === "FINANCE_INTERNAL" && (
                  <Badge variant="secondary">Finance only</Badge>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap">{c.content}</p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <Textarea
          rows={3}
          aria-label="New comment"
          placeholder="Write a comment"
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          {canAddInternalNote ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={isInternal}
                onChange={(e) => setIsInternal(e.target.checked)}
                className="size-5 accent-primary"
              />
              Finance only, hidden from the claimant
            </label>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            loading={isSubmitting}
            disabled={!content.trim() || isSubmitting}
          >
            {isSubmitting ? "Posting..." : "Post Comment"}
          </Button>
        </div>
      </form>
    </div>
  );
}
