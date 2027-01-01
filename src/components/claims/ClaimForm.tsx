"use client";

import {
  needsBeneficiary,
  validateItemClassification,
} from "@/lib/claims-v2";
import type { AttachmentDraft } from "./ExpenseItemsEditor";
import { Select } from "@/components/ui/select";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ChevronLeft } from "lucide-react";
import {
  MALAYSIAN_BANKS,
  resolveCanonicalBank,
  validateBankAccountString,
  maskBankAccountNumber,
} from "@/lib/constants/banks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { ExpenseItemsEditor, ExpenseItemDraft } from "./ExpenseItemsEditor";
import { useAuth } from "@/lib/auth/context";
import {
  claimsClient,
  iamClient,
  masterDataClient,
  workspaceStore,
} from "@/lib/domains";
import { Claim, Profile } from "@/lib/types/database";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils/formatters";
import {
  calculateTotalAmount,
  moneyToCents,
  parseMoneyInput,
} from "@/lib/utils/calculations";
import { showToast } from "@/lib/utils/toast";

// The stock guidance text repeats what the form already shows. A message an
// admin has written themselves still appears.
const STOCK_GUIDANCE =
  /^(Please ensure (all receipts are itemized|each receipt card)|Add your receipts if available)/i;

interface ClaimFormProps {
  initialClaim?: Claim | null;
  isEditMode?: boolean;
}

export function ClaimForm({
  initialClaim,
  isEditMode = false,
}: ClaimFormProps) {
  const router = useRouter();
  const { user } = useAuth();

  const ministries = masterDataClient.getMinistries();
  const formConfig = masterDataClient.getSetting("claim_form_config") || {
    declaration_text:
      "I confirm that these expenses were incurred for legitimate ministry purposes in accordance with Harvest Generation financial policies, have not previously been claimed or reimbursed from any other source, and are supported by the authentic receipts and documents provided.",
    allow_claimant_change_ministry: true,
    require_vendor_name: false,
    require_receipt_for_all_expenses: false,
    enable_internal_reference: true,
    form_guidance_banner:
      "Add your receipts if available, then enter the payment and expense details.",
    max_file_size_mb: 10,
    max_attachment_count: 15,
  };

  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
  });

  // 01: Claimant Details & Saved Bank Profile State
  const [profiles, setProfiles] = useState<Profile[]>(() =>
    iamClient.getProfiles(),
  );
  const [selectedPayeeProfileId, setSelectedPayeeProfileId] = useState<string>(
    initialClaim?.claimant_id || user?.id || "",
  );
  const [profileSearchQuery, setProfileSearchQuery] = useState("");
  const [showPayeeDetails, setShowPayeeDetails] = useState(false);
  const refreshPayeeDetails = useRef(false);

  // Add New Claimant Bank Profile Modal State
  const [isAddBankProfileOpen, setIsAddBankProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileEmail, setNewProfileEmail] = useState("");
  const [newProfilePhone, setNewProfilePhone] = useState("");
  const [newProfileBankCode, setNewProfileBankCode] = useState("MBBEMYKL");
  const [newProfileHolderName, setNewProfileHolderName] = useState("");
  const [newProfileAccountNumber, setNewProfileAccountNumber] = useState("");
  const [newProfileError, setNewProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [claimantName, setClaimantName] = useState(
    initialClaim?.claimant_name ||
      initialClaim?.claimant?.full_name ||
      user?.full_name ||
      "",
  );
  const [claimantEmail, setClaimantEmail] = useState(
    initialClaim?.claimant_email ||
      initialClaim?.claimant?.email ||
      user?.email ||
      "",
  );
  const [claimantPhone, setClaimantPhone] = useState(
    initialClaim?.claimant_phone ||
      initialClaim?.claimant?.phone ||
      user?.phone ||
      "",
  );
  const initialResolvedBank = resolveCanonicalBank(
    initialClaim?.bank_code ||
      initialClaim?.bank_name ||
      user?.bank_code ||
      user?.bank_name ||
      "MBBEMYKL",
  );
  const [bankName, setBankName] = useState(
    initialResolvedBank?.name ||
      initialClaim?.bank_name ||
      user?.bank_name ||
      "Maybank / Malayan Banking Berhad",
  );
  const [bankCode, setBankCode] = useState(
    initialResolvedBank?.swiftCode || "MBBEMYKL",
  );
  const [bankAccountHolderName, setBankAccountHolderName] = useState(
    initialClaim?.bank_account_holder_name ||
      user?.bank_account_holder_name ||
      initialClaim?.claimant_name ||
      user?.full_name ||
      "",
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialClaim?.bank_account_number || user?.bank_account_number || "",
  );

  // Preserve any historical attachments from an existing claim
  const [historicalAttachments] = useState<AttachmentDraft[]>(
    (initialClaim?.attachments || []).filter((a) => !a.expense_id),
  );
  const savedClaimId = useRef<string | null>(null);
  const attachLateReceipt = async (id: string, attachment: AttachmentDraft) => {
    try {
      await workspaceStore.dispatchDomainCommand(
        "/api/v1/claims",
        "attach_receipt",
        { claim_id: id, attachment },
      );
    } catch (error) {
      showToast.error(
        error instanceof Error
          ? error.message
          : "Your receipt could not be attached.",
      );
    }
  };

  const [payToSupplier, setPayToSupplier] = useState(
    Boolean(initialClaim?.claimant_id && initialClaim.claimant_id !== user?.id),
  );

  const categories = masterDataClient.getCategories();

  const supplierOptions = profiles.filter(
    (p) =>
      p.is_payee_only &&
      p.status === "ACTIVE" &&
      p.full_name.toLowerCase().includes(profileSearchQuery.toLowerCase()),
  );
  // May be missing for an existing claim whose supplier is no longer listed.
  const selectedSupplier = profiles.find(
    (p) => p.id === selectedPayeeProfileId,
  );
  const supplierPaymentSummary = () => {
    // Existing claims keep their saved payment snapshot until refreshed.
    const useSnapshot =
      initialClaim?.claimant_id === selectedPayeeProfileId &&
      !refreshPayeeDetails.current;
    const method = useSnapshot
      ? initialClaim?.payee_payment_method
      : selectedSupplier?.payment_method;
    if (method === "JOMPAY") {
      const biller = useSnapshot
        ? initialClaim?.jompay_details?.biller_name
        : selectedSupplier?.jompay_biller_name;
      return ["JomPAY", biller].filter(Boolean).join(" · ");
    }
    const bank = resolveCanonicalBank(bankCode || bankName)?.name || bankName;
    if (!bankAccountNumber) return "Payment details saved with this supplier";
    return [bank, maskBankAccountNumber(bankAccountNumber)]
      .filter(Boolean)
      .join(" · ");
  };

  // 02: Claim Details State
  // Derive team securely from claimant/submitter profile or settings rather than manual entry
  const derivedMinistryId =
    initialClaim?.ministry_id ||
    user?.ministry_id ||
    user?.default_ministry_id ||
    profiles.find((p) => p.id === user?.id)?.ministry_id ||
    ministries.find((m) => m.is_active)?.id ||
    "";
  const [claimDate, setClaimDate] = useState(initialClaim?.claim_date || today);
  const [purpose] = useState(initialClaim?.purpose || "");
  const [contextName, setContextName] = useState(initialClaim?.context_name || "");
  const contextData = {
    context_name: contextName.trim() || null,
    context_kind: contextName.trim()
      ? initialClaim?.context_kind ||
        ministries.find((m) => m.id === derivedMinistryId)?.context_kind ||
        "EVENT"
      : null,
    context_value_id:
      contextName.trim() && contextName.trim() === initialClaim?.context_name
        ? initialClaim.context_value_id || null
        : null,
  };

  const [internalRef, setInternalRef] = useState(
    initialClaim?.internal_reference || "",
  );

  // 03: Expense Items State
  // Default "Who was it for?" to INTERNAL on newly created items
  const [expenses, setExpenses] = useState<ExpenseItemDraft[]>(() => {
    if (initialClaim?.expenses && initialClaim.expenses.length > 0) {
      return initialClaim.expenses.map((e) => {
        const matchingAttachment = (initialClaim.attachments || []).find(
          (a) => a.expense_id === e.id,
        );
        return {
          id: e.id,
          temp_id: crypto.randomUUID(),
          expense_date: e.expense_date,
          expense_category_id: e.expense_category_id || undefined,
          vendor: e.vendor || "",
          description: e.description,
          amount:
            initialClaim?.recurring_schedule_id && Number(e.amount) === 0
              ? ""
              : e.amount,
          notes: e.notes || "",
          invoice_number: e.invoice_number || "",
          beneficiary_type: e.beneficiary_type || "INTERNAL",
          sort_order: e.sort_order,
          attachment: matchingAttachment
            ? {
                id: matchingAttachment.id,
                expense_id: e.id,
                original_filename: matchingAttachment.original_filename,
                file_size: matchingAttachment.file_size,
                mime_type: matchingAttachment.mime_type,
                storage_path: matchingAttachment.storage_path,
                file_category: matchingAttachment.file_category,
                uploaded_by: matchingAttachment.uploaded_by,
                signed_url: matchingAttachment.signed_url,
              }
            : null,
        };
      });
    }

    if (initialClaim?.attachments && initialClaim.attachments.length > 0) {
      // Claim duplication preserved Part 1 attachments: populate them into Expense Items
      return initialClaim.attachments.map((att, idx) => {
        const tempId = crypto.randomUUID();
        return {
          temp_id: tempId,
          expense_date: today,
          vendor: "",
          description: "",
          amount: "",
          notes: "",
          beneficiary_type: "INTERNAL",
          sort_order: idx + 1,
          attachment: {
            id: att.id,
            expense_id: tempId,
            original_filename: att.original_filename,
            file_size: att.file_size,
            mime_type: att.mime_type,
            storage_path: att.storage_path,
            file_category: att.file_category,
            uploaded_by: att.uploaded_by,
            signed_url: att.signed_url,
          },
        };
      });
    }

    return [
      {
        temp_id: crypto.randomUUID(),
        expense_date: today,
        vendor: "",
        description: "",
        amount: "",
        notes: "",
        beneficiary_type: "INTERNAL",
        sort_order: 1,
        attachment: null,
      },
    ];
  });

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [leaveHref, setLeaveHref] = useState<string | null>(null);
  const requestKey = useRef<string>();
  if (!requestKey.current && typeof window !== "undefined")
    requestKey.current = crypto.randomUUID();

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const navigate = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element).closest<HTMLAnchorElement>(
        "a[href]",
      );
      if (!link || link.target === "_blank" || link.hasAttribute("download"))
        return;
      const destination = new URL(link.href);
      if (
        destination.origin !== location.origin ||
        destination.href === location.href ||
        destination.hash
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveHref(destination.pathname + destination.search);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty]);

  useEffect(() => {
    const unsub = workspaceStore.subscribeDomains(
      ["iam", "master-data"],
      () => {
        setProfiles(iamClient.getProfiles());
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (error) {
      errorRef.current?.focus();
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  const handleSelectClaimantProfile = (profile: Profile) => {
    refreshPayeeDetails.current = true;
    setPayToSupplier(profile.id !== user?.id);
    setSelectedPayeeProfileId(profile.id);
    setClaimantName(profile.full_name || "");
    setClaimantEmail(profile.email || user?.email || "");
    setClaimantPhone(profile.phone || user?.phone || "");
    const resolved = resolveCanonicalBank(
      profile.bank_code || profile.bank_name,
    );
    if (resolved) {
      setBankName(resolved.name);
      setBankCode(resolved.swiftCode);
    } else if (profile.bank_name) {
      setBankName(profile.bank_name);
    }
    setBankAccountHolderName(
      profile.bank_account_holder_name || profile.full_name || "",
    );
    setBankAccountNumber(profile.bank_account_number || "");
    setProfileSearchQuery(profile.full_name || "");

    setDirty(true);
  };

  const handleOpenAddBankProfile = (prefillName?: string) => {
    const nameToUse = (
      prefillName ??
      profileSearchQuery ??
      claimantName
    ).trim();
    setNewProfileName(nameToUse);
    setNewProfileHolderName(nameToUse);
    setNewProfileEmail(claimantEmail || user?.email || "");
    setNewProfilePhone(claimantPhone || user?.phone || "");
    setNewProfileBankCode(bankCode || "MBBEMYKL");
    setNewProfileAccountNumber("");
    setNewProfileError(null);

    setIsAddBankProfileOpen(true);
  };

  const handleSaveNewBankProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setNewProfileError(null);
    if (!newProfileName.trim()) {
      setNewProfileError("Please enter the claimant's full name.");
      return;
    }
    const resolvedBank = resolveCanonicalBank(newProfileBankCode);
    if (!resolvedBank) {
      setNewProfileError("Please select a valid bank from the SBP directory.");
      return;
    }
    const acctValidation = validateBankAccountString(newProfileAccountNumber);
    if (!acctValidation.valid) {
      setNewProfileError(
        acctValidation.error || "Please enter a valid bank account number.",
      );
      return;
    }

    setIsSavingProfile(true);
    try {
      const savedProfile = await iamClient.saveClaimantBankProfile({
        full_name: newProfileName.trim(),
        email: newProfileEmail.trim() || user?.email || undefined,
        phone: newProfilePhone.trim() || undefined,
        bank_name: resolvedBank.name,
        bank_code: resolvedBank.swiftCode,
        bank_account_holder_name:
          newProfileHolderName.trim() || newProfileName.trim(),
        bank_account_number: acctValidation.normalized,
        ministry_id: derivedMinistryId || null,
      });
      setProfiles(iamClient.getProfiles());
      handleSelectClaimantProfile(savedProfile);
      setIsAddBankProfileOpen(false);
      showToast.success(
        `${savedProfile.full_name} saved and linked to this claim.`,
        "Supplier added",
      );
    } catch (err: any) {
      setNewProfileError(
        err instanceof Error
          ? err.message
          : "Failed to save claimant bank profile.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleFillMyDetails = () => {
    if (user) {
      setPayToSupplier(false);
      setSelectedPayeeProfileId(user.id);
      setClaimantName(user.full_name);
      setClaimantEmail(user.email);
      setClaimantPhone(user.phone || "");
      const resolved = resolveCanonicalBank(user.bank_code || user.bank_name);
      // Clear what is not saved, so a supplier's account never stays on a claim
      // paid to the claimant.
      setBankName(resolved?.name || "");
      setBankCode(resolved?.swiftCode || "");
      setBankAccountHolderName(user.bank_account_holder_name || user.full_name);
      setBankAccountNumber(user.bank_account_number || "");
      setProfileSearchQuery(user.full_name || "");
      setDirty(true);
    }
  };

  const validate = (): string | null => {
    if (payToSupplier && !selectedPayeeProfileId) return "Choose a supplier.";
    if (!claimantName.trim()) return "Please enter the claimant full name.";
    if (
      claimantEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(claimantEmail.trim())
    ) {
      return "Please enter a valid claimant email address.";
    }

    const resolvedBank = resolveCanonicalBank(bankCode || bankName);
    if (!payToSupplier && !resolvedBank)
      return "Please select a supported bank.";
    const acctValidation = validateBankAccountString(bankAccountNumber);
    if (!payToSupplier && !acctValidation.valid)
      return (
        acctValidation.error || "Please enter a valid bank account number."
      );

    if (expenses.length === 0) return "Please add at least one expense item.";

    for (let i = 0; i < expenses.length; i++) {
      const e = expenses[i];
      if (!e.expense_date) return `Item ${i + 1}: Date is required.`;
      const classificationError = validateItemClassification(e, categories);
      if (classificationError) return `Item ${i + 1}: ${classificationError}`;
      const amountCents = moneyToCents(e.amount);
      if (amountCents === null || amountCents <= 0)
        return `Item ${i + 1}: Enter a positive amount with at most two decimal places.`;
      if (formConfig.require_receipt_for_all_expenses && !e.attachment) {
        return `Item ${i + 1}: Please upload the supporting receipt file.`;
      }
    }

    return null;
  };

  const gatherAttachments = () => {
    // Preserve any existing general attachments from historical claims
    const atts: any[] = [...historicalAttachments];
    expenses.forEach((e) => {
      if (e.attachment) {
        atts.push({
          ...e.attachment,
          temp_id: e.temp_id,
          expense_temp_id: e.temp_id,
          expense_id: e.id || e.temp_id || null,
        });
      }
    });
    return atts;
  };

  const handleSaveDraft = async () => {
    setIsSavingDraft(true);
    setError(null);
    try {
      const validExpenses = expenses;
      const claimData = {
        id: isEditMode && initialClaim?.id ? initialClaim.id : undefined,
        submitted_by_user_id: user?.id || "u-sarah-02",
        claimant_id:
          selectedPayeeProfileId ||
          initialClaim?.claimant_id ||
          user?.id ||
          "u-sarah-02",
        payee_profile_id: selectedPayeeProfileId || undefined,
        refresh_payee_details: refreshPayeeDetails.current,
        claimant_name:
          claimantName.trim() || user?.full_name || "Unknown Claimant",
        claimant_email: claimantEmail.trim() || user?.email || "",
        claimant_phone: claimantPhone.trim() || user?.phone || "",
        bank_name:
          resolveCanonicalBank(bankCode || bankName)?.name ||
          bankName.trim() ||
          undefined,
        bank_code:
          resolveCanonicalBank(bankCode || bankName)?.swiftCode || undefined,
        bank_account_holder_name:
          bankAccountHolderName.trim() ||
          claimantName.trim() ||
          user?.full_name ||
          "" ||
          undefined,
        bank_account_number:
          bankAccountNumber.replace(/[\s\-]/g, "") || undefined,
        ministry_id: derivedMinistryId || undefined,
        ...contextData,
        claim_date: claimDate,
        purpose: purpose || "",
        internal_reference: internalRef || undefined,
        expenses: validExpenses.map((e, idx) => ({
          id: e.id,
          temp_id: e.temp_id,
          expense_date: e.expense_date,
          expense_category_id: e.expense_category_id,
          vendor: e.vendor || undefined,
          description: e.description || "",
          amount: parseMoneyInput(e.amount),
          notes: e.notes || undefined,
          invoice_number: e.invoice_number || undefined,
          beneficiary_type: needsBeneficiary(
            categories.find((c) => c.id === e.expense_category_id),
          )
            ? e.beneficiary_type || "INTERNAL"
            : null,
          sort_order: idx + 1,
          attachment: e.attachment
            ? {
                ...e.attachment,
                temp_id: e.temp_id,
                expense_temp_id: e.temp_id,
                expense_id: e.id || e.temp_id || null,
              }
            : undefined,
        })),
        attachments: gatherAttachments(),
      };

      const savedClaim = await claimsClient.saveClaimDraft({
        ...claimData,
        version: initialClaim?.version,
        request_key: requestKey.current,
      });
      setDirty(false);
      showToast.flashSuccess(
        isEditMode
          ? "Changes have been saved to the draft."
          : "Claim draft saved successfully.",
        "Draft Saved",
      );
      router.push(`/claims/${savedClaim.id}`);
    } catch (err: any) {
      setError(err?.message || "Failed to save draft.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const claimData = {
        id: isEditMode && initialClaim?.id ? initialClaim.id : undefined,
        submitted_by_user_id: user?.id || "u-sarah-02",
        claimant_id:
          selectedPayeeProfileId ||
          initialClaim?.claimant_id ||
          user?.id ||
          "u-sarah-02",
        payee_profile_id: selectedPayeeProfileId || undefined,
        refresh_payee_details: refreshPayeeDetails.current,
        claimant_name: claimantName.trim(),
        claimant_email: claimantEmail.trim(),
        claimant_phone: claimantPhone.trim(),
        bank_name:
          resolveCanonicalBank(bankCode || bankName)?.name || bankName.trim(),
        bank_code:
          resolveCanonicalBank(bankCode || bankName)?.swiftCode || bankCode,
        bank_account_holder_name:
          bankAccountHolderName.trim() || claimantName.trim(),
        bank_account_number: bankAccountNumber.replace(/[\s\-]/g, ""),
        ministry_id: derivedMinistryId || undefined,
        ...contextData,
        claim_date: claimDate,
        purpose: purpose.trim(),
        internal_reference: internalRef.trim() || undefined,

        expenses: expenses.map((e, idx) => ({
          id: e.id,
          temp_id: e.temp_id,
          expense_date: e.expense_date,
          expense_category_id: e.expense_category_id,
          vendor: e.vendor || undefined,
          description: e.description.trim(),
          amount: parseMoneyInput(e.amount),
          notes: e.notes || undefined,
          invoice_number: e.invoice_number || undefined,
          beneficiary_type: needsBeneficiary(
            categories.find((c) => c.id === e.expense_category_id),
          )
            ? e.beneficiary_type || "INTERNAL"
            : null,
          sort_order: idx + 1,
          attachment: e.attachment
            ? {
                ...e.attachment,
                temp_id: e.temp_id,
                expense_temp_id: e.temp_id,
                expense_id: e.id || e.temp_id || null,
              }
            : undefined,
        })),
        attachments: gatherAttachments(),
      };

      const submitted = await claimsClient.submitClaim({
        ...claimData,
        version: initialClaim?.version,
        request_key: requestKey.current,
      });
      savedClaimId.current = submitted.id;
      setDirty(false);
      showToast.flashSuccess(
        isEditMode
          ? "Changes have been made and submitted for review."
          : "Claim has been submitted successfully.",
        "Claim Submitted",
      );
      router.push(`/claims/${submitted.id}`);
    } catch (err: any) {
      setError(err?.message || "Failed to submit expense claim.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmount = calculateTotalAmount(expenses);
  const guidance = formConfig.form_guidance_banner?.trim();
  const payeeBank = resolveCanonicalBank(bankCode || bankName);
  const payeeIncomplete = !claimantName || !bankAccountNumber || !payeeBank;
  const busy = isSavingDraft || isSubmitting;

  // Once opened for missing details, stay open while they are being typed.
  useEffect(() => {
    if (!payToSupplier && payeeIncomplete) setShowPayeeDetails(true);
  }, [payToSupplier, payeeIncomplete]);

  return (
    <>
      <form
        onChangeCapture={() => setDirty(true)}
        onSubmit={handleSubmit}
        className="claim-form lg:grid lg:grid-cols-[minmax(0,1fr)_13.5rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_16.25rem] xl:gap-16"
      >
        <div className="min-w-0 space-y-8 lg:space-y-12">
          <header>
            <div className="-mt-2 mb-1 flex items-center justify-between lg:mb-0 lg:mt-0">
              <Link
                href="/claims"
                aria-label="Back to claims"
                className="-ml-3 inline-flex size-11 items-center justify-center rounded-lg transition-colors hover:bg-muted lg:hidden"
              >
                <ChevronLeft aria-hidden="true" className="size-6" />
              </Link>
              <Button
                type="button"
                variant="link"
                loading={isSavingDraft}
                disabled={busy}
                onClick={handleSaveDraft}
                className="-mr-2 px-2 lg:hidden"
              >
                Save Draft
              </Button>
            </div>
            <h1 className="page-title">
              {isEditMode
                ? `Edit claim ${initialClaim?.claim_number || ""}`
                : "Submit a claim"}
            </h1>
          </header>

          {error && (
            <Alert ref={errorRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Please check your submission</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {guidance && !STOCK_GUIDANCE.test(guidance) && (
            <p className="text-sm text-muted-foreground">{guidance}</p>
          )}

          {initialClaim?.recurring_schedule_id && (
            <p className="text-sm text-muted-foreground">
              Due {initialClaim.recurring_due_date} · Last bill{" "}
              {initialClaim.recurring_previous_amount == null
                ? "none"
                : formatCurrency(initialClaim.recurring_previous_amount)}
            </p>
          )}

          <section className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="eventOutreachName">
                Event/Outreach Name{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <Input
                id="eventOutreachName"
                value={contextName}
                onChange={(e) => {
                  setContextName(e.target.value);
                  setDirty(true);
                }}
              />
            </div>

            {initialClaim?.recurring_schedule_id ? (
              <div>
                <h2 className="text-sm font-medium">Pay to</h2>
                <p className="mt-2 font-semibold">{claimantName}</p>
                <p className="ref text-xs text-muted-foreground">
                  {initialClaim.payee_payment_method === "JOMPAY"
                    ? "JomPAY"
                    : [
                        initialClaim.bank_name || initialClaim.bank_code,
                        maskBankAccountNumber(
                          initialClaim.bank_account_number || "",
                        ),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p id="payToLabel" className="text-sm font-medium">
                    Who should receive the payment?
                  </p>
                  <div
                    id="payTo"
                    role="group"
                    aria-labelledby="payToLabel"
                    className="segmented"
                  >
                    <button
                      type="button"
                      aria-pressed={!payToSupplier}
                      onClick={() => {
                        if (!payToSupplier) return;
                        setPayToSupplier(false);
                        handleFillMyDetails();
                        setDirty(true);
                      }}
                    >
                      Me
                    </button>
                    <button
                      type="button"
                      aria-pressed={payToSupplier}
                      onClick={() => {
                        if (payToSupplier) return;
                        setPayToSupplier(true);
                        setSelectedPayeeProfileId("");
                        setProfileSearchQuery("");
                        setDirty(true);
                      }}
                    >
                      A supplier
                    </button>
                  </div>
                </div>

                {payToSupplier ? (
                  selectedPayeeProfileId ? (
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="break-words font-semibold">
                            {claimantName}
                          </p>
                          <p className="ref break-words text-xs text-muted-foreground">
                            {supplierPaymentSummary()}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="link"
                          className="-mr-2 shrink-0 px-2"
                          onClick={() => {
                            setSelectedPayeeProfileId("");
                            setProfileSearchQuery("");
                            setDirty(true);
                          }}
                        >
                          Change
                        </Button>
                      </div>
                      {isEditMode &&
                        selectedSupplier &&
                        initialClaim?.claimant_id === selectedSupplier.id &&
                        !refreshPayeeDetails.current && (
                          <Button
                            type="button"
                            variant="link"
                            className="-ml-2 px-2"
                            onClick={() =>
                              handleSelectClaimantProfile(selectedSupplier)
                            }
                          >
                            Use latest saved details
                          </Button>
                        )}
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        aria-label="Search suppliers"
                        placeholder="Search suppliers"
                        value={profileSearchQuery}
                        onChange={(e) => setProfileSearchQuery(e.target.value)}
                      />
                      <Select
                        aria-label="Supplier"
                        className="w-full"
                        required
                        value=""
                        onValueChange={(nextValue) => {
                          if (nextValue === "__ADD_NEW__") {
                            handleOpenAddBankProfile();
                            return;
                          }
                          const p = profiles.find((p) => p.id === nextValue);
                          if (p) handleSelectClaimantProfile(p);
                        }}
                      >
                        <option value="">Choose a supplier</option>
                        {supplierOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.full_name}
                          </option>
                        ))}
                        <option value="__ADD_NEW__">Add new supplier</option>
                      </Select>
                    </div>
                  )
                ) : (
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">
                          {claimantName || "Your payment details"}
                        </p>
                        <p className="ref text-xs text-muted-foreground">
                          {payeeBank && bankAccountNumber
                            ? `${payeeBank.name.split(" / ")[0]} · ${maskBankAccountNumber(bankAccountNumber)}`
                            : "Bank details needed"}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="link"
                        aria-expanded={showPayeeDetails}
                        aria-controls="payeeDetails"
                        disabled={payeeIncomplete && showPayeeDetails}
                        className="-mr-2 shrink-0 px-2"
                        onClick={() => setShowPayeeDetails((open) => !open)}
                      >
                        {showPayeeDetails ? "Done" : "Change"}
                      </Button>
                    </div>
                    <div
                      id="payeeDetails"
                      hidden={!showPayeeDetails}
                      className="mt-5 space-y-4"
                    >
                      <div className="space-y-2">
                        <label htmlFor="claimantName">Name</label>
                        <Input
                          id="claimantName"
                          value={claimantName}
                          onChange={(e) => setClaimantName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="bankNameSelect">Bank</label>
                        <Select
                          id="bankNameSelect"
                          className="w-full"
                          required
                          value={payeeBank?.swiftCode || ""}
                          onValueChange={(nextValue) => {
                            const bank = resolveCanonicalBank(nextValue);
                            if (bank) {
                              setBankCode(bank.swiftCode);
                              setBankName(bank.name);
                            }
                            setDirty(true);
                          }}
                        >
                          <option value="">Choose bank</option>
                          {MALAYSIAN_BANKS.map((bank) => (
                            <option key={bank.swiftCode} value={bank.swiftCode}>
                              {bank.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <label htmlFor="bankAccountHolderName">
                            Account holder name
                          </label>
                          <Input
                            id="bankAccountHolderName"
                            required
                            value={bankAccountHolderName || claimantName}
                            onChange={(e) =>
                              setBankAccountHolderName(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="bankAccountNumber">
                            Account number
                          </label>
                          <Input
                            id="bankAccountNumber"
                            inputMode="numeric"
                            required
                            className="ref"
                            value={bankAccountNumber}
                            onChange={(e) =>
                              setBankAccountNumber(e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="claimantEmail">
                            Email{" "}
                            <span className="font-normal text-muted-foreground">
                              (optional)
                            </span>
                          </label>
                          <Input
                            id="claimantEmail"
                            type="email"
                            value={claimantEmail}
                            onChange={(e) => setClaimantEmail(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="claimantPhone">
                            Phone{" "}
                            <span className="font-normal text-muted-foreground">
                              (optional)
                            </span>
                          </label>
                          <Input
                            id="claimantPhone"
                            type="tel"
                            value={claimantPhone}
                            onChange={(e) => setClaimantPhone(e.target.value)}
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="link"
                        className="-ml-2 px-2"
                        onClick={handleFillMyDetails}
                      >
                        Reset to my saved details
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <ExpenseItemsEditor
            expenses={expenses}
            categories={categories}
            userId={user?.id || ""}
            maxFileSizeMb={formConfig.max_file_size_mb}
            onChange={(items) => {
              setExpenses(items);
              setDirty(true);
            }}
            onAttachmentUploaded={(att) => {
              if (savedClaimId.current) {
                void attachLateReceipt(savedClaimId.current, att);
              }
            }}
          />

          <details className="group border-t border-border pt-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded font-medium [&::-webkit-details-marker]:hidden">
              Claim date and reference
              <ChevronDown
                aria-hidden="true"
                className="size-5 text-muted-foreground transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="grid gap-4 pt-3 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="claimDate">Claim date</label>
                <Input
                  type="date"
                  id="claimDate"
                  value={claimDate}
                  onChange={(e) => setClaimDate(e.target.value)}
                  required
                />
              </div>
              {formConfig.enable_internal_reference !== false && (
                <div className="space-y-2">
                  <label htmlFor="internalRef">
                    Reference code{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </label>
                  <Input
                    id="internalRef"
                    value={internalRef}
                    onChange={(e) => setInternalRef(e.target.value)}
                  />
                </div>
              )}
            </div>
          </details>
        </div>

        {/* Desktop: the total and actions stay beside the form. */}
        <aside className="sticky top-8 hidden self-start rounded-2xl bg-background p-5 lg:block xl:p-6">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="font-heading text-2xl font-semibold tabular-nums xl:text-[2rem] xl:leading-tight">
            {formatCurrency(totalAmount)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}
          </p>
          <div className="mt-5 grid gap-2.5">
            <Button type="submit" loading={isSubmitting} disabled={busy}>
              Submit Claim
            </Button>
            <Button
              type="button"
              variant="outline"
              loading={isSavingDraft}
              disabled={busy}
              onClick={handleSaveDraft}
            >
              Save Draft
            </Button>
          </div>
        </aside>

        {/* Phones and tablets: the same, within reach of the thumb. */}
        <div className="scroll-fade-up pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-10 lg:hidden">
          <div className="glass pointer-events-auto mx-auto flex max-w-lg items-center justify-between gap-4 rounded-3xl py-2.5 pl-5 pr-2.5 shadow-lg">
            <div className="min-w-0 leading-tight">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="truncate font-heading text-lg font-semibold tabular-nums">
                {formatCurrency(totalAmount)}
              </p>
            </div>
            <Button
              type="submit"
              size="lg"
              loading={isSubmitting}
              disabled={busy}
              className="shrink-0 rounded-2xl"
            >
              Submit Claim
            </Button>
          </div>
        </div>
      </form>

      <Dialog
        open={isAddBankProfileOpen}
        onOpenChange={(open) => {
          if (!open && !isSavingProfile) setIsAddBankProfileOpen(false);
        }}
      >
        <DialogHeader>
          <DialogTitle>Add new supplier</DialogTitle>
        </DialogHeader>

        <form
          onSubmit={handleSaveNewBankProfile}
          className="claim-form mt-5 space-y-4"
        >
          <div className="space-y-2">
            <label htmlFor="newProfileName">Supplier name</label>
            <Input
              id="newProfileName"
              type="text"
              value={newProfileName}
              onChange={(e) => {
                const val = e.target.value;
                setNewProfileName(val);
                if (
                  !newProfileHolderName ||
                  newProfileHolderName === newProfileName
                ) {
                  setNewProfileHolderName(val);
                }
              }}
              disabled={isSavingProfile}
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="newProfileBankCode">Bank</label>
            <Select
              id="newProfileBankCode"
              value={newProfileBankCode}
              onValueChange={(nextValue) => setNewProfileBankCode(nextValue)}
              disabled={isSavingProfile}
              className="w-full"
              required
            >
              {MALAYSIAN_BANKS.map((bank) => (
                <option key={bank.swiftCode} value={bank.swiftCode}>
                  {bank.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="newProfileHolderName">Account holder name</label>
              <Input
                id="newProfileHolderName"
                type="text"
                value={newProfileHolderName}
                onChange={(e) => setNewProfileHolderName(e.target.value)}
                disabled={isSavingProfile}
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="newProfileAccountNumber">Account number</label>
              <Input
                id="newProfileAccountNumber"
                type="text"
                inputMode="numeric"
                value={newProfileAccountNumber}
                onChange={(e) => setNewProfileAccountNumber(e.target.value)}
                disabled={isSavingProfile}
                className="ref"
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="newProfileEmail">
                Email{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <Input
                id="newProfileEmail"
                type="email"
                value={newProfileEmail}
                onChange={(e) => setNewProfileEmail(e.target.value)}
                disabled={isSavingProfile}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="newProfilePhone">
                Phone{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>
              <Input
                id="newProfilePhone"
                type="tel"
                value={newProfilePhone}
                onChange={(e) => setNewProfilePhone(e.target.value)}
                disabled={isSavingProfile}
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Finance checks new bank details.
          </p>

          {newProfileError && (
            <p role="alert" className="text-sm text-destructive">
              {newProfileError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddBankProfileOpen(false)}
              disabled={isSavingProfile}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={isSavingProfile}
              disabled={isSavingProfile}
            >
              {isSavingProfile ? "Saving..." : "Save supplier"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog
        open={leaveHref !== null}
        onOpenChange={(open) => {
          if (!open) setLeaveHref(null);
        }}
      >
        <DialogTitle>Leave this claim?</DialogTitle>
        <p className="mt-3 text-sm text-muted-foreground">
          Your changes have not been saved.
        </p>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setLeaveHref(null)}
          >
            Keep editing
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const href = leaveHref;
              setDirty(false);
              setLeaveHref(null);
              if (href) router.push(href);
            }}
          >
            Discard changes
          </Button>
          <Button
            type="button"
            loading={isSavingDraft}
            disabled={isSavingDraft || isSubmitting}
            onClick={async () => {
              setLeaveHref(null);
              await handleSaveDraft();
            }}
          >
            {isSavingDraft ? "Saving..." : "Save draft"}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
