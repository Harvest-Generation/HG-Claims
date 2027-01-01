"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { Camera, FileText, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { needsBeneficiary } from "@/lib/claims-v2";
import { Select } from "@/components/ui/select";
import { ExpenseCategory, ClaimAttachment } from "@/lib/types/database";
import { saveReceipt } from "@/lib/data/receipts";

const ReceiptViewerModal = dynamic(
  () => import("./ReceiptViewerModal").then((m) => m.ReceiptViewerModal),
  { ssr: false },
);

export interface AttachmentDraft {
  id?: string;
  expense_id?: string | null;
  original_filename: string;
  file_size: number;
  mime_type: string;
  storage_path: string;
  file_category: "RECEIPT" | "INVOICE" | "SUPPORTING_DOC" | "OTHER";
  uploaded_by: string;
  signed_url?: string;
}

export interface ExpenseItemDraft {
  id?: string;
  temp_id?: string;
  expense_date: string;
  expense_category_id?: string | null;
  vendor?: string;
  invoice_number?: string;
  beneficiary_type?: "INTERNAL" | "EXTERNAL" | null;
  description: string;
  amount: number | string;
  notes?: string;
  sort_order: number;
  attachment?: AttachmentDraft | null;
}

interface ExpenseItemsEditorProps {
  expenses: ExpenseItemDraft[];
  categories?: ExpenseCategory[];
  userId: string;
  onChange: (items: ExpenseItemDraft[]) => void;
  onAttachmentUploaded?: (attachment: AttachmentDraft, index: number) => void;
  disabled?: boolean;
  maxFileSizeMb?: number;
  requireVendorName?: boolean;
}

interface ExpenseReceiptCardProps {
  categories: ExpenseCategory[];
  item: ExpenseItemDraft;
  index: number;
  canDelete: boolean;
  disabled: boolean;
  isUploading: boolean;
  isDragOver: boolean;
  uploadError?: string;
  previewUrl?: string;
  hasRetryableFile?: boolean;
  maxFileSizeMb: number;
  onUpdateField: (
    index: number,
    field: keyof ExpenseItemDraft,
    value: any,
  ) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onFileUpload: (index: number, files: FileList | null) => void;
  onRetryUpload: (index: number) => void;
  onRemoveAttachment: (index: number) => void;
  onPreviewAttachment: (attachment: ClaimAttachment) => void;
  onDragOverChange: (index: number | null) => void;
  registerFileInput: (index: number, el: HTMLInputElement | null) => void;
  registerCameraInput: (index: number, el: HTMLInputElement | null) => void;
  triggerFileInput: (index: number) => void;
  triggerCameraInput: (index: number) => void;
  cardRef?: (el: HTMLElement | null) => void;
}

/** The attached image itself, or a plain file mark for documents. */
function ReceiptThumb({ url, mime }: { url?: string; mime: string }) {
  return (
    <span className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-zinc-500">
      {url && mime?.startsWith("image/") ? (
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <FileText aria-hidden="true" className="size-6" strokeWidth={1.5} />
      )}
    </span>
  );
}

const ExpenseReceiptCard = React.memo(function ExpenseReceiptCard({
  item,
  categories,
  index,
  canDelete,
  disabled,
  isUploading,
  isDragOver,
  uploadError,
  previewUrl,
  hasRetryableFile,
  maxFileSizeMb,
  onUpdateField,
  onDuplicate,
  onDelete,
  onFileUpload,
  onRetryUpload,
  onRemoveAttachment,
  onPreviewAttachment,
  onDragOverChange,
  registerFileInput,
  registerCameraInput,
  triggerFileInput,
  triggerCameraInput,
  cardRef,
}: ExpenseReceiptCardProps) {
  const selectedCategory = categories.find(
    (c) => c.id === item.expense_category_id,
  );
  const showBeneficiary = needsBeneficiary(selectedCategory);

  return (
    <section
      ref={cardRef}
      data-testid={`expense-item-${index + 1}`}
      aria-labelledby={`expense-${index}-title`}
      className="expense-item-card scroll-mt-8 space-y-5"
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={`expense-${index}-title`} className="section-title">
          Expense {index + 1}
        </h2>
        {!disabled && (
          <div className="-mr-2 flex">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onDuplicate(index)}
              className="px-2 font-medium text-muted-foreground"
              aria-label={`Duplicate expense ${index + 1}`}
            >
              Duplicate
            </Button>
            {canDelete && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => onDelete(index)}
                className="px-2 font-medium text-muted-foreground hover:text-destructive"
                aria-label={`Remove expense ${index + 1}`}
              >
                Remove
              </Button>
            )}
          </div>
        )}
      </div>

      <div>
        <input
          type="file"
          ref={(el) => registerFileInput(index, el)}
          accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xls,.docx,.doc"
          className="hidden"
          onChange={(e) => onFileUpload(index, e.target.files)}
        />
        <input
          type="file"
          ref={(el) => registerCameraInput(index, el)}
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => onFileUpload(index, e.target.files)}
        />

        {item.attachment ? (
          <div className="flex items-center gap-4">
            <ReceiptThumb url={previewUrl} mime={item.attachment.mime_type} />
            <div className="min-w-0 flex-1">
              <p
                className="truncate font-medium"
                title={item.attachment.original_filename}
              >
                {item.attachment.original_filename}
              </p>
              <div className="-ml-2 flex flex-wrap">
                <Button
                  type="button"
                  variant="link"
                  className="px-2"
                  onClick={() =>
                    onPreviewAttachment(
                      item.attachment as unknown as ClaimAttachment,
                    )
                  }
                >
                  View
                </Button>
                {!disabled && (
                  <>
                    <Button
                      type="button"
                      variant="link"
                      className="px-2"
                      loading={isUploading}
                      disabled={isUploading}
                      onClick={() => triggerFileInput(index)}
                    >
                      Replace
                    </Button>
                    <Button
                      type="button"
                      variant="link"
                      className="px-2 text-muted-foreground"
                      onClick={() => onRemoveAttachment(index)}
                      aria-label={`Remove ${item.attachment.original_filename}`}
                    >
                      Remove
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Touch: the camera first. */}
            <div className="grid grid-cols-2 gap-2.5 sm:hidden">
              <Button
                type="button"
                variant="soft"
                className="h-14"
                loading={isUploading}
                disabled={disabled || isUploading}
                onClick={() => triggerCameraInput(index)}
              >
                {!isUploading && (
                  <Camera aria-hidden="true" className="size-5" />
                )}
                {isUploading ? "Uploading" : "Take photo"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-14"
                disabled={disabled || isUploading}
                onClick={() => triggerFileInput(index)}
              >
                Choose file
              </Button>
            </div>
            <button
              type="button"
              aria-label={`Upload receipt for expense ${index + 1}`}
              disabled={disabled || isUploading}
              onDragOver={(e) => {
                e.preventDefault();
                onDragOverChange(index);
              }}
              onDragLeave={() => onDragOverChange(null)}
              onDrop={(e) => {
                e.preventDefault();
                onDragOverChange(null);
                onFileUpload(index, e.dataTransfer.files);
              }}
              onClick={() => triggerFileInput(index)}
              className={`hidden w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-7 transition-colors sm:flex ${
                isDragOver
                  ? "border-primary bg-rose-50"
                  : "border-input hover:bg-zinc-50"
              }`}
            >
              <Upload
                aria-hidden="true"
                className="size-5 shrink-0"
                strokeWidth={1.75}
              />
              <span className="font-semibold">
                {isUploading ? "Uploading..." : "Add receipt"}
              </span>
              <span className="text-xs text-muted-foreground">
                Photo, PDF, Excel or Word, up to {maxFileSizeMb} MB
              </span>
            </button>
          </>
        )}

        {uploadError && (
          <div
            role="alert"
            className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm text-destructive"
          >
            <span className="min-w-0 break-words">{uploadError}</span>
            {hasRetryableFile && !isUploading && (
              <Button
                type="button"
                variant="link"
                className="-ml-2 px-2"
                onClick={() => onRetryUpload(index)}
              >
                Retry Upload
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
        <div className="space-y-2">
          <label htmlFor={`receipt-${index}-amount`}>Amount (RM)</label>
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            id={`receipt-${index}-amount`}
            value={item.amount}
            disabled={disabled}
            onChange={(e) => onUpdateField(index, "amount", e.target.value)}
            placeholder="0.00"
            className="tabular-nums"
            required
          />
        </div>

        <div className="space-y-2">
          <label htmlFor={`receipt-${index}-date`}>Date</label>
          <Input
            type="date"
            id={`receipt-${index}-date`}
            value={item.expense_date}
            disabled={disabled}
            onChange={(e) =>
              onUpdateField(index, "expense_date", e.target.value)
            }
            required
          />
        </div>

        <div className="col-span-2 space-y-2">
          <label htmlFor={`receipt-${index}-category`}>What was it?</label>
          <Select
            className="w-full"
            id={`receipt-${index}-category`}
            value={item.expense_category_id || ""}
            disabled={disabled}
            onValueChange={(nextValue) =>
              onUpdateField(index, "expense_category_id", nextValue)
            }
            required
          >
            <option value="">Choose an expense type</option>
            {categories
              .filter(
                (c) =>
                  (c.is_active && c.code.startsWith("V2_")) ||
                  c.id === item.expense_category_id,
              )
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        </div>

        {showBeneficiary && (
          <div className="col-span-2 space-y-2">
            <label htmlFor={`receipt-${index}-beneficiary`}>
              Who was it for?
            </label>
            <Select
              className="w-full"
              id={`receipt-${index}-beneficiary`}
              value={item.beneficiary_type || "INTERNAL"}
              disabled={disabled}
              onValueChange={(nextValue) =>
                onUpdateField(index, "beneficiary_type", nextValue)
              }
              required
            >
              <option value="INTERNAL">Internal</option>
              <option value="EXTERNAL">External</option>
            </Select>
          </div>
        )}

        <div className="col-span-2 space-y-2">
          <label htmlFor={`receipt-${index}-description`}>
            Description{" "}
            {selectedCategory?.code !== "V2_OTHER" && (
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            )}
          </label>
          <Input
            id={`receipt-${index}-description`}
            value={item.description}
            disabled={disabled}
            required={selectedCategory?.code === "V2_OTHER"}
            onChange={(e) =>
              onUpdateField(index, "description", e.target.value)
            }
          />
        </div>

        <div className="col-span-2 space-y-2">
          <label htmlFor={`receipt-${index}-invoice`}>
            Receipt number{" "}
            <span className="font-normal text-muted-foreground">
                (optional)
              </span>
          </label>
          <Input
            id={`receipt-${index}-invoice`}
            value={item.invoice_number || ""}
            disabled={disabled}
            className="ref"
            onChange={(e) =>
              onUpdateField(index, "invoice_number", e.target.value)
            }
          />
        </div>
      </div>
    </section>
  );
});

export function ExpenseItemsEditor({
  expenses,
  categories = [],
  userId,
  onChange,
  onAttachmentUploaded,
  disabled = false,
  maxFileSizeMb = 10,
}: ExpenseItemsEditorProps) {
  const [previewAttachment, setPreviewAttachment] =
    useState<ClaimAttachment | null>(null);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({});
  const [retryableFiles, setRetryableFiles] = useState<Record<number, File>>(
    {},
  );
  const [scrollTargetId, setScrollTargetId] = useState<string | null>(null);
  // Images picked on this page, so the receipt itself can be shown.
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const previewUrlsRef = useRef(previewUrls);
  previewUrlsRef.current = previewUrls;
  useEffect(
    () => () =>
      Object.values(previewUrlsRef.current).forEach((url) =>
        URL.revokeObjectURL(url),
      ),
    [],
  );
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const cameraInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  const expensesRef = useRef(expenses);
  expensesRef.current = expenses;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onAttachmentUploadedRef = useRef(onAttachmentUploaded);
  onAttachmentUploadedRef.current = onAttachmentUploaded;

  // Auto-scroll to newly added or duplicated item
  useEffect(() => {
    if (scrollTargetId && cardRefs.current[scrollTargetId]) {
      cardRefs.current[scrollTargetId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
      setScrollTargetId(null);
    }
  }, [scrollTargetId, expenses]);

  const registerFileInput = useCallback(
    (index: number, el: HTMLInputElement | null) => {
      fileInputRefs.current[index] = el;
    },
    [],
  );

  const registerCameraInput = useCallback(
    (index: number, el: HTMLInputElement | null) => {
      cameraInputRefs.current[index] = el;
    },
    [],
  );

  const triggerFileInput = useCallback((index: number) => {
    fileInputRefs.current[index]?.click();
  }, []);

  const triggerCameraInput = useCallback((index: number) => {
    cameraInputRefs.current[index]?.click();
  }, []);

  const addReceipt = useCallback(() => {
    const current = expensesRef.current;
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kuala_Lumpur",
    });
    const newTempId = crypto.randomUUID();
    const newItem: ExpenseItemDraft = {
      temp_id: newTempId,
      expense_date: today,
      expense_category_id: undefined,
      description: "",
      amount: "",
      notes: "",
      invoice_number: "",
      vendor: "",
      beneficiary_type: "INTERNAL",
      sort_order: current.length + 1,
      attachment: null,
    };
    setScrollTargetId(newTempId);
    onChangeRef.current([...current, newItem]);
  }, []);

  const removeReceipt = useCallback((index: number) => {
    const current = expensesRef.current;
    if (current.length <= 1) return;
    const updated = current.filter((_, i) => i !== index);
    onChangeRef.current(updated);
  }, []);

  // Duplication: Copies receipt attachment, NOT entered expense details. Defaults to Internal.
  const duplicateReceipt = useCallback((index: number) => {
    const current = expensesRef.current;
    const item = current[index];
    if (!item) return;

    const sourceAttachment = item.attachment;
    const newTempId = crypto.randomUUID();
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Kuala_Lumpur",
    });

    const duplicatedAttachment: AttachmentDraft | null = sourceAttachment
      ? {
          ...sourceAttachment,
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          expense_id: newTempId,
        }
      : null;

    const duplicated: ExpenseItemDraft = {
      temp_id: newTempId,
      expense_date: today,
      expense_category_id: undefined,
      description: "",
      amount: "",
      invoice_number: "",
      notes: "",
      vendor: "",
      beneficiary_type: "INTERNAL",
      sort_order: current.length + 1,
      attachment: duplicatedAttachment,
    };

    setScrollTargetId(newTempId);
    onChangeRef.current([...current, duplicated]);
  }, []);

  const updateField = useCallback(
    (index: number, field: keyof ExpenseItemDraft, value: any) => {
      const current = expensesRef.current;
      const existing = current[index];
      if (!existing || existing[field] === value) return;
      const updated = [...current];
      updated[index] = {
        ...existing,
        [field]: value,
        // Preserve saved or selected beneficiary_type; default to INTERNAL if unset
        ...(field === "expense_category_id"
          ? { beneficiary_type: existing.beneficiary_type || "INTERNAL" }
          : {}),
      };
      onChangeRef.current(updated);
    },
    [],
  );

  const handleFileUpload = useCallback(
    async (index: number, files: FileList | null) => {
      if (!files || files.length === 0 || disabled) return;
      const file = files[0];

      if (file.size > maxFileSizeMb * 1024 * 1024) {
        setUploadErrors((prev) => ({
          ...prev,
          [index]: `${file.name} exceeds the ${maxFileSizeMb} MB limit.`,
        }));
        return;
      }

      const allowedMimes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ];

      const isAllowed =
        allowedMimes.includes(file.type) ||
        file.name.match(/\.(pdf|jpg|jpeg|png|xlsx|xls|docx|doc)$/i);
      if (!isAllowed) {
        setUploadErrors((prev) => ({
          ...prev,
          [index]: `${file.name}: invalid format. Please use PDF, JPG, PNG, Excel, or Word.`,
        }));
        return;
      }

      setUploadingIdx(index);
      setUploadErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });

      const storagePath = `${userId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      try {
        const uploadedPath = await saveReceipt(storagePath, file);
        const current = expensesRef.current;
        const currentItem = current[index];
        if (!currentItem) return;
        const targetExpenseId =
          currentItem.id || currentItem.temp_id || `temp-${index}`;
        const newAttachment: AttachmentDraft = {
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          expense_id: targetExpenseId,
          original_filename: file.name,
          file_size: file.size,
          mime_type: file.type || "application/octet-stream",
          storage_path: uploadedPath || storagePath,
          file_category: "RECEIPT",
          uploaded_by: userId,
        };

        if (file.type.startsWith("image/")) {
          const url = URL.createObjectURL(file);
          setPreviewUrls((prev) => ({
            ...prev,
            [newAttachment.storage_path]: url,
          }));
        }

        const updated = [...current];
        updated[index] = { ...currentItem, attachment: newAttachment };
        onChangeRef.current(updated);
        onAttachmentUploadedRef.current?.(newAttachment, index);
        setRetryableFiles((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      } catch (err: any) {
        setRetryableFiles((prev) => ({
          ...prev,
          [index]: file,
        }));
        setUploadErrors((prev) => ({
          ...prev,
          [index]: `${file.name} upload failed: ${err?.message || "Please check connection or file size."}`,
        }));
      } finally {
        setUploadingIdx(null);
        if (fileInputRefs.current[index]) {
          fileInputRefs.current[index]!.value = "";
        }
        if (cameraInputRefs.current[index]) {
          cameraInputRefs.current[index]!.value = "";
        }
      }
    },
    [disabled, maxFileSizeMb, userId],
  );

  const retryableFilesRef = useRef(retryableFiles);
  retryableFilesRef.current = retryableFiles;

  const handleRetryUpload = useCallback(
    (index: number) => {
      const file = retryableFilesRef.current[index];
      if (!file) return;
      const dt = {
        0: file,
        length: 1,
        item: (i: number) => (i === 0 ? file : null),
      } as unknown as FileList;
      void handleFileUpload(index, dt);
    },
    [handleFileUpload],
  );

  const removeAttachmentFromReceipt = useCallback((index: number) => {
    const current = expensesRef.current;
    if (!current[index]) return;
    const updated = [...current];
    updated[index] = { ...current[index], attachment: null };
    onChangeRef.current(updated);
  }, []);

  const canDelete = (expenses || []).length > 1;

  return (
    <div className="space-y-10">
        {(expenses || []).map((item, idx) => {
          const key = item.id || item.temp_id || `item-${idx}`;
          return (
            <ExpenseReceiptCard
              key={key}
              item={item}
              categories={categories}
              index={idx}
              canDelete={canDelete}
              disabled={disabled}
              isUploading={uploadingIdx === idx}
              isDragOver={dragOverIdx === idx}
              uploadError={uploadErrors[idx]}
              previewUrl={
                item.attachment
                  ? previewUrls[item.attachment.storage_path]
                  : undefined
              }
              hasRetryableFile={Boolean(retryableFiles[idx])}
              maxFileSizeMb={maxFileSizeMb}
              onUpdateField={updateField}
              onDuplicate={duplicateReceipt}
              onDelete={removeReceipt}
              onFileUpload={handleFileUpload}
              onRetryUpload={handleRetryUpload}
              onRemoveAttachment={removeAttachmentFromReceipt}
              onPreviewAttachment={setPreviewAttachment}
              onDragOverChange={setDragOverIdx}
              registerFileInput={registerFileInput}
              registerCameraInput={registerCameraInput}
              triggerFileInput={triggerFileInput}
              triggerCameraInput={triggerCameraInput}
              cardRef={(el) => {
                if (item.temp_id) cardRefs.current[item.temp_id] = el;
                else if (item.id) cardRefs.current[item.id] = el;
              }}
            />
          );
        })}

      {!disabled && (
        <Button
          type="button"
          variant="secondary"
          onClick={addReceipt}
          className="h-12 w-full"
        >
          <Plus aria-hidden="true" className="size-[1.125rem]" />
          Add another expense
        </Button>
      )}

      {/* Viewer Modal */}
      {previewAttachment && (
        <ReceiptViewerModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
        />
      )}
    </div>
  );
}
