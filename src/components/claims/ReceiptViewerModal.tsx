"use client";
import { useEffect, useState } from "react";
import { Dialog, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClaimAttachment } from "@/lib/types/database";
import { formatFileSize } from "@/lib/utils/formatters";
import { getReceipt } from "@/lib/data/receipts";
import { FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function ReceiptViewerModal({ attachment, onClose }: { attachment: ClaimAttachment | null; onClose: () => void }) {
  const [source, setSource] = useState<{ path: string; url: string } | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!attachment) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    setSource(null);
    setLoading(true);
    async function load() {
      try {
        const file = await getReceipt(attachment!.storage_path);
        const url = file ? (objectUrl = URL.createObjectURL(file)) : attachment!.signed_url || "";
        if (cancelled && objectUrl) URL.revokeObjectURL(objectUrl);
        if (!cancelled) setSource({ path: attachment!.storage_path, url });
      } catch {
        if (!cancelled) setSource({ path: attachment!.storage_path, url: attachment!.signed_url || "" });
      } finally { if (!cancelled) setLoading(false); }
    }
    void load();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [attachment]);
  if (!attachment) return null;
  const url = source?.path === attachment.storage_path ? source.url : "";
  const isImage = attachment.mime_type.startsWith("image/");
  return (
    <Dialog open={!!attachment} onOpenChange={(open) => !open && onClose()}>
      <DialogHeader>
        <DialogTitle className="break-words [overflow-wrap:anywhere]">
          {attachment.original_filename}
        </DialogTitle>
      </DialogHeader>
      <div className="mt-4 flex min-h-40 items-center justify-center overflow-hidden rounded-xl bg-muted">
        {loading ? (
          <p role="status" className="text-muted-foreground">
            Loading...
          </p>
        ) : !url ? (
          <p role="alert" className="p-6 text-center">
            This file is unavailable. Ask the claimant to attach it again.
          </p>
        ) : isImage ? (
          <img
            src={url}
            alt={attachment.original_filename}
            className="max-h-[62svh] max-w-full object-contain"
            onError={() => setSource(null)}
          />
        ) : (
          <FileText
            aria-hidden="true"
            className="size-12 text-zinc-500"
            strokeWidth={1.25}
          />
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {formatFileSize(attachment.file_size)}
        </p>
        {url && (
          <a
            href={url}
            download={attachment.original_filename}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "secondary" })}
          >
            Open file
          </a>
        )}
      </div>
    </Dialog>
  );
}
