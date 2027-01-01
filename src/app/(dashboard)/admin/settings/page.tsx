"use client";

import React, { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageHeader";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { masterDataClient } from "@/lib/domains";
import { showToast } from "@/lib/utils/toast";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-border pt-7 first-of-type:border-t-0 first-of-type:pt-0 xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-8 xl:space-y-0">
      <h2 className="section-title">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  className = "",
  ...input
}: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...input} />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
      <Checkbox
        className="size-[1.125rem]"
        checked={checked}
        onCheckedChange={onChange}
      />
      {label}
    </label>
  );
}

export default function SystemSettingsPage() {

  // Load existing settings from DB
  const numberingSetting = masterDataClient.getSetting("claim_numbering") || { prefix: "HG", year_format: "YYYY", digits: 6 };
  const orgSetting = masterDataClient.getSetting("organization_profile") || {
    name: "Harvest Generation",
    short_name: "HG",
    registration_no: "PPM-003-10-14051998",
    address: "Petaling Jaya, Selangor, Malaysia",
    phone: "+60 3-7956 1234",
    email: "finance@harvestgeneration.org",
    currency: "RM",
  };
  const formConfigSetting = masterDataClient.getSetting("claim_form_config") || {
    declaration_text: "I confirm that these expenses were incurred for legitimate ministry purposes in accordance with Harvest Generation financial policies, have not previously been claimed or reimbursed from any other source, and are supported by the authentic receipts and documents provided.",
    allow_claimant_change_ministry: true,
    require_vendor_name: false,
    require_receipt_for_all_expenses: false,
    enable_internal_reference: true,
    form_guidance_banner: "Please ensure all receipts are itemized and clear before submitting for approval.",
    max_file_size_mb: 10,
    max_attachment_count: 15,
  };
  const notifSetting = masterDataClient.getSetting("notification_settings") || {
    email_enabled: true,
    in_app_enabled: true,
    notify_on_submit: true,
    notify_on_approval: true,
    notify_on_payment: true,
  };

  // State
  const [prefix, setPrefix] = useState(numberingSetting.prefix);
  const [digits, setDigits] = useState(numberingSetting.digits || 6);

  const [orgName, setOrgName] = useState(orgSetting.name);
  const [regNo, setRegNo] = useState(orgSetting.registration_no || "");
  const [address, setAddress] = useState(orgSetting.address || "");
  const [phone, setPhone] = useState(orgSetting.phone || "");
  const [email, setEmail] = useState(orgSetting.email || "");
  const [currency, setCurrency] = useState(orgSetting.currency || "RM");

  const jompayConfig = masterDataClient.getSetting("jompay_export_config") || {};
  const [failureEmail, setFailureEmail] = useState(jompayConfig.fail_email_1 || "jonchiam@harvestgen.org");
  const [guidanceBanner, setGuidanceBanner] = useState(formConfigSetting.form_guidance_banner || "");
  const [requireVendor, setRequireVendor] = useState(formConfigSetting.require_vendor_name || false);
  const [requireReceipt, setRequireReceipt] = useState(formConfigSetting.require_receipt_for_all_expenses);
  const [enableInternalRef, setEnableInternalRef] = useState(formConfigSetting.enable_internal_reference);
  const [maxFileSize, setMaxFileSize] = useState(formConfigSetting.max_file_size_mb || 10);
  const [maxFiles, setMaxFiles] = useState(formConfigSetting.max_attachment_count || 15);

  const notifEmail = false;
  const [notifInApp, setNotifInApp] = useState(notifSetting.in_app_enabled);

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveAll = async () => {
    try {
      setIsSaving(true);
      await masterDataClient.updateSettings([
        { key: "jompay_export_config", value: { fail_email_1: failureEmail, fail_email_2: "" } },
        { key: "claim_numbering", value: {
        prefix,
        year_format: "YYYY",
        digits: Number(digits),
        } },
        { key: "organization_profile", value: {
        name: orgName,
        registration_no: regNo,
        address,
        phone,
        email,
        currency,
        } },
        { key: "claim_form_config", value: {

        allow_claimant_change_ministry: true,
        require_vendor_name: requireVendor,
        require_receipt_for_all_expenses: requireReceipt,
        enable_internal_reference: enableInternalRef,
        form_guidance_banner: guidanceBanner,
        max_file_size_mb: Number(maxFileSize),
        max_attachment_count: Number(maxFiles),
        } },
        { key: "notification_settings", value: {
        email_enabled: notifEmail,
        in_app_enabled: notifInApp,
        notify_on_submit: true,
        notify_on_approval: true,
        notify_on_payment: true,
        } },
      ]);

      showToast.success("Changes have been made.", "Settings Saved");
    } catch (error) {
      showToast.error(error instanceof Error ? error.message : "Unable to save changes.", "Save Error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppLayout>
      <div>
        <div className="space-y-8">
          <PageHeader
            title="Form settings"
            back={{ href: "/admin", label: "Settings" }}
          >
            <Button
              onClick={handleSaveAll}
              loading={isSaving}
              className="max-lg:hidden"
            >
              Save changes
            </Button>
          </PageHeader>

          <Section title="Claim form">
            <Field
              id="form-note"
              label="Note at the top of the form (optional)"
              value={guidanceBanner}
              onChange={(e) => setGuidanceBanner(e.target.value)}
            />
            <div>
              <Toggle
                label="Vendor name required"
                checked={requireVendor}
                onChange={setRequireVendor}
              />
              <Toggle
                label="Receipt required"
                checked={requireReceipt}
                onChange={setRequireReceipt}
              />
              <Toggle
                label="Show internal reference"
                checked={enableInternalRef}
                onChange={setEnableInternalRef}
              />
            </div>
            <div className="grid grid-cols-2 items-end gap-4">
              <Field
                id="max-file-size"
                label="Largest file (MB)"
                type="number"
                min="1"
                max="50"
                value={maxFileSize}
                onChange={(e) => setMaxFileSize(Number(e.target.value))}
              />
              <Field
                id="max-files"
                label="Files per claim"
                type="number"
                min="1"
                max="30"
                value={maxFiles}
                onChange={(e) => setMaxFiles(Number(e.target.value))}
              />
            </div>
          </Section>

          <Section title="Claim numbers">
            <div className="grid grid-cols-2 items-end gap-4">
              <Field
                id="number-prefix"
                label="Starts with"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              />
              <Field
                id="number-digits"
                label="Digits"
                type="number"
                min="4"
                max="8"
                value={digits}
                onChange={(e) => setDigits(Number(e.target.value))}
              />
            </div>
            <p className="text-muted-foreground">
              Example:{" "}
              <span className="ref font-semibold text-foreground">
                {prefix}-{new Date().getFullYear()}-{"0".repeat(Math.min(5, Math.max(0, digits - 3)))}125
              </span>
            </p>
          </Section>

          <Section title="Organisation">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="org-name"
                label="Name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                required
              />
              <Field
                id="org-registration"
                label="Registration number"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
              />
              <Field
                id="org-address"
                label="Registered address"
                className="sm:col-span-2"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Field
                id="org-email"
                label="Finance email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Field
                id="org-phone"
                label="Finance phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Field
                id="org-currency"
                label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              />
            </div>
          </Section>

          <Section title="Alerts">
            <Field
              id="jompay-fail-email"
              label="Email for failed JomPAY payments"
              type="email"
              value={failureEmail}
              onChange={(e) => setFailureEmail(e.target.value)}
              required
            />
            <Toggle
              label="Show notifications in the app"
              checked={notifInApp}
              onChange={setNotifInApp}
            />
          </Section>

          <Button
            onClick={handleSaveAll}
            loading={isSaving}
            className="w-full lg:hidden"
          >
            Save changes
          </Button>
        </div>
      </div>
    </AppLayout>
  );
}
