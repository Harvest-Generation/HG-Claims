"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface RejectModalProps {
  open: boolean;
  claimNumber?: string | null;
  onConfirm: (reason: string) => Promise<void> | void;
  onCancel: () => void;
  loading?: boolean;
}

export function RejectModal({
  open,
  claimNumber,
  onConfirm,
  onCancel,
  loading = false,
}: RejectModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    if (!reason.trim() || reason.trim().length < 3) {
      setError("Give a reason.");
      return;
    }
    setError("");
    await onConfirm(reason.trim());
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onCancel()}>
      <DialogHeader>
        <DialogTitle>Reject {claimNumber || "claim"}?</DialogTitle>
        <DialogDescription>
          This is final. To ask for changes, use Return instead.
        </DialogDescription>
      </DialogHeader>

      <div className="mt-4">
        <div className="space-y-2">
          <label htmlFor="reject-claim-reason" className="block text-sm font-medium">
            Reason
          </label>
          <Textarea
            id="reject-claim-reason"
            aria-invalid={!!error}
            aria-describedby={error ? "reject-claim-error" : undefined}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
          {error && (
            <p
              id="reject-claim-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button
          variant="outline"
          onClick={onCancel}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button
          onClick={handleConfirm}
          loading={loading}
          disabled={loading || !reason.trim()}
          variant="destructive"
        >
          {loading ? "Rejecting..." : "Confirm Rejection"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
