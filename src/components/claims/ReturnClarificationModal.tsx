"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ReturnClarificationModalProps {
  open: boolean;
  claimNumber?: string | null;
  onConfirm: (reason: string) => Promise<void> | void;
  onCancel: () => void;
  loading?: boolean;
}

export function ReturnClarificationModal({
  open,
  claimNumber,
  onConfirm,
  onCancel,
  loading = false,
}: ReturnClarificationModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    if (!reason.trim() || reason.trim().length < 3) {
      setError("Say what needs fixing.");
      return;
    }
    setError("");
    await onConfirm(reason.trim());
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onCancel()}>
      <DialogHeader>
        <DialogTitle>Return {claimNumber || "claim"}</DialogTitle>
      </DialogHeader>

      <div className="mt-4">
        <div className="space-y-2">
          <label htmlFor="return-claim-reason" className="block text-sm font-medium">
            What needs fixing?
          </label>
          <Textarea
            id="return-claim-reason"
            aria-invalid={!!error}
            aria-describedby={error ? "return-claim-error" : undefined}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
          {error && (
            <p
              id="return-claim-error"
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
        >
          {loading ? "Returning..." : "Return to Claimant"}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
