"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { iamClient, workspaceStore } from "@/lib/domains";
import { currentUserRoles, formatRole, roleLabels } from "@/lib/auth/roles";
import type { Profile, RoleCode, SignupInvitation } from "@/lib/types/database";
import { formatDate } from "@/lib/utils/formatters";
import { showToast } from "@/lib/utils/toast";

const roles: RoleCode[] = ["TEAM_LEAD", "FINANCE"];
const field = "space-y-1.5";
const form = "space-y-4";
const userRow = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3.5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem_4rem] xl:gap-6 xl:py-2.5";
const inviteRow = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem_17rem] xl:gap-6 xl:py-2.5";
const listHead = "hidden border-b border-border pb-2.5 text-xs font-medium text-muted-foreground xl:grid xl:gap-6";

function RoleOptions({ value, onChange }: { value: RoleCode[]; onChange: (roles: RoleCode[]) => void }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 font-medium">Additional roles (optional)</legend>
      {roles.map((role) => (
        <label key={role} className="flex min-h-11 cursor-pointer items-center gap-3">
          <Checkbox
            className="size-[1.125rem]"
            checked={value.includes(role)}
            onCheckedChange={(checked) => onChange(checked ? [...value, role] : value.filter((item) => item !== role))}
          />
          {roleLabels[role]}
        </label>
      ))}
    </fieldset>
  );
}

function UserList({ profiles, onEdit }: {
  profiles: Profile[];
  onEdit: (profile: Profile) => void;
}) {
  if (!profiles.length) return <EmptyState title="No people yet" />;
  return (
    <div>
      <div className={`${listHead} xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem_4rem]`} aria-hidden="true">
        <span>Name</span><span>Role</span><span>Status</span>
      </div>
      <ul className="divide-y divide-border">
        {profiles.map((profile) => {
          const active = profile.status === "ACTIVE";
          const ready = active && profile.onboarding_completed_at;
          const displayedRoles = currentUserRoles(profile.roles);
          return (
            <li key={profile.id} className={userRow}>
              <div className="min-w-0">
                <p className="break-words font-semibold">{profile.full_name || "Pending setup"}</p>
                <p className="break-words text-xs text-muted-foreground">{profile.email}</p>
              </div>
              <div className="col-start-1 flex flex-wrap items-center gap-x-3 gap-y-1 xl:contents">
                <p className="text-xs text-muted-foreground xl:text-sm xl:text-foreground">
                  {displayedRoles.length ? displayedRoles.map(formatRole).join(", ") : profile.is_payee_only ? "Saved payee" : "Member"}
                </p>
                <div>
                  {ready ? (
                    <span className="hidden text-muted-foreground xl:inline">Active</span>
                  ) : (
                    <Badge variant={active ? "warning" : "secondary"}>
                      {active ? "Pending setup" : profile.status === "SUSPENDED" ? "Suspended" : "Inactive"}
                    </Badge>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                className="col-start-2 row-span-2 row-start-1 -mr-3 px-3 xl:col-start-4 xl:row-span-1 xl:justify-self-end"
                aria-label={`Edit ${profile.full_name || profile.email}`}
                onClick={() => onEdit(profile)}
              >
                Edit
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function UserManagementPage() {
  const [profiles, setProfiles] = useState(() => iamClient.getProfiles().filter(p => !p.is_payee_only));
  const [invitations, setInvitations] = useState(() => iamClient.getSignupInvitations());
  const [activeTab, setActiveTab] = useState<"users" | "invitations">("users");
  const [dialog, setDialog] = useState<"email" | "link" | "edit" | "delete" | null>(null);
  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [deletingInvite, setDeletingInvite] = useState<SignupInvitation | null>(null);
  const [email, setEmail] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<RoleCode[]>([]);
  const [inviteRole, setInviteRole] = useState<RoleCode | "">("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresDays, setExpiresDays] = useState(7);
  const [description, setDescription] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => workspaceStore.subscribeDomains(["iam"], () => {
    setProfiles(iamClient.getProfiles().filter(p => !p.is_payee_only));
    setInvitations(iamClient.getSignupInvitations());
  }), []);

  useEffect(() => {
    if (activeTab !== "invitations") return;

    const refresh = () => {
      if (document.visibilityState === "visible") {
        void iamClient.refreshInvitations().catch(() => {
          // Keep the last count visible while the connection is unavailable.
        });
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [activeTab]);

  function openDialog(next: typeof dialog) {
    setError("");
    setGeneratedLink("");
    setCopied(false);
    setDialog(next);
  }

  function openEmail() {
    setEmail("");
    setSelectedRoles([]);
    openDialog("email");
  }

  function openLink() {
    setInviteRole("");
    setMaxUses("1");
    setExpiresDays(7);
    setDescription("");
    openDialog("link");
  }

  function openEdit(profile: Profile) {
    setEditingUser(profile);
    setSelectedRoles(currentUserRoles(profile.roles));
    openDialog("edit");
  }

  async function run(action: () => Promise<void>, fallback: string) {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function sendInvite(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await iamClient.inviteUserByEmail({ email: email.trim(), roles: selectedRoles });
      setActiveTab("users");
      setDialog(null);
      showToast.success(`Invitation sent to ${email.trim()}.`);
    }, "Unable to send the invitation.");
  }

  function createLink(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      const result = await iamClient.createSignupInvitation({
        role_code: inviteRole || null,
        max_uses: Number(maxUses),
        expires_in_days: expiresDays,
        description: description.trim() || undefined,
      });
      const url = new URL(result.signup_url || `/signup?invite=${result.raw_token}`, window.location.origin).href;
      setLinks((previous) => ({ ...previous, [result.id]: url }));
      setGeneratedLink(url);
      setActiveTab("invitations");
    }, "Unable to create the invitation link.");
  }

  function saveUser(event: FormEvent) {
    event.preventDefault();
    if (!editingUser) return;
    void run(async () => {
      await iamClient.updateProfile(editingUser.id, {
        full_name: editingUser.full_name,
        phone: editingUser.phone,
        ...(editingUser.is_payee_only ? {} : { roles: selectedRoles }),
      });
      setDialog(null);
      showToast.success("User updated.");
    }, "Unable to save the user.");
  }

  async function toggleStatus(profile: Profile) {
    try {
      const status = profile.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      await iamClient.updateProfile(profile.id, { status });
      showToast.success(status === "ACTIVE" ? "User activated." : "User deactivated.");
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Unable to update the user.");
    }
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      if (generatedLink === url) setCopied(true);
      showToast.success("Invitation link copied.");
    } catch {
      showToast.error("Unable to copy the invitation link.");
    }
  }

  async function revokeInvite(id: string) {
    if (!confirm("Revoke this invitation link? It will stop accepting sign-ups.")) return;
    try {
      await iamClient.revokeSignupInvitation(id);
      showToast.success("Invitation revoked.");
    } catch (err) {
      showToast.error(err instanceof Error ? err.message : "Unable to revoke the invitation.");
    }
  }

  function deleteInvite() {
    if (!deletingInvite) return;
    void run(async () => {
      await iamClient.deleteSignupInvitation(deletingInvite.id);
      setDialog(null);
      showToast.success("Invitation deleted.");
    }, "Unable to delete the invitation.");
  }

  const formError = error && <Alert variant="destructive" className="p-3">{error}</Alert>;
  const cancel = <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>;

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader title="People" back={{ href: "/admin", label: "Settings" }}>
          <Button variant="secondary" onClick={openLink}>Create link</Button>
          <Button onClick={openEmail}>Invite by email</Button>
        </PageHeader>

        <div className="segmented sm:w-fit" role="group" aria-label="User management view">
          {([["users", "Users", profiles.length], ["invitations", "Invitation links", invitations.length]] as const).map(([tab, label, count]) => (
            <button
              type="button"
              key={tab}
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
            >
              {label}<span className="ml-2 tabular-nums text-muted-foreground">{count}</span>
            </button>
          ))}
        </div>

        {activeTab === "users" ? (
          <UserList profiles={profiles} onEdit={openEdit} />
        ) : invitations.length === 0 ? (
          <EmptyState title="No invitation links yet" />
        ) : (
          <div>
            <div className={`${listHead} xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_9rem_17rem]`} aria-hidden="true">
              <span>Role</span><span>Used</span><span>Status</span>
            </div>
            <ul className="divide-y divide-border">
              {invitations.map((invite) => {
                const expired = new Date(invite.expires_at).getTime() <= Date.now();
                const used = invite.use_count >= invite.max_uses;
                const status = used ? "Used" : !invite.is_active ? "Revoked" : expired ? "Expired" : "Active";
                const url = links[invite.id];
                return (
                  <li key={invite.id} className={inviteRow}>
                    <div className="min-w-0">
                      <p className="font-semibold">{currentUserRoles(invite.role_code ? [invite.role_code] : []).map(formatRole).join(", ") || "Member"}</p>
                      {invite.description && <p className="break-words text-xs text-muted-foreground">{invite.description}</p>}
                    </div>
                    <p className="col-start-1 text-xs text-muted-foreground xl:col-start-auto xl:text-sm">
                      {invite.use_count} of {invite.max_uses} used · Expires {formatDate(invite.expires_at, "d MMM yyyy")}
                    </p>
                    <div className="col-start-2 row-start-1 justify-self-end xl:col-start-auto xl:row-start-auto xl:justify-self-start">
                      <Badge variant={status === "Active" ? "success" : "secondary"}>{status}</Badge>
                    </div>
                    <div className="col-span-2 -mx-3 flex flex-wrap xl:col-span-1 xl:justify-end">
                      {status === "Active" && url && <Button variant="link" className="px-3" onClick={() => copyLink(url)}>Copy link</Button>}
                      {status === "Active" && <Button variant="ghost" className="px-3" onClick={() => revokeInvite(invite.id)}>Revoke</Button>}
                      <Button variant="ghost" className="px-3 text-destructive" onClick={() => { setDeletingInvite(invite); openDialog("delete"); }}>Delete</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open && !busy) setDialog(null); }}>
        {dialog === "email" && (
          <>
            <DialogHeader><DialogTitle>Invite by email</DialogTitle></DialogHeader>
            <form className={form} onSubmit={sendInvite}>
              <fieldset disabled={busy} className={form}>
                <div className={field}>
                  <Label htmlFor="invite-email">Email address</Label>
                  <Input id="invite-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <RoleOptions value={selectedRoles} onChange={setSelectedRoles} />
              </fieldset>
              {formError}
              <DialogFooter>{cancel}<Button type="submit" loading={busy}>Send invitation</Button></DialogFooter>
            </form>
          </>
        )}

        {dialog === "link" && (
          <>
            <DialogHeader><DialogTitle>{generatedLink ? "Invitation link ready" : "Create invitation link"}</DialogTitle></DialogHeader>
            {generatedLink ? (
              <div className={form}>
                <p className="text-sm text-muted-foreground">Copy this link now. You can&apos;t see it again later.</p>
                <div className="flex gap-2">
                  <Input aria-label="Invitation link" value={generatedLink} readOnly onFocus={(e) => e.target.select()} />
                  <Button variant="secondary" onClick={() => copyLink(generatedLink)}>
                    <Copy aria-hidden="true" className="size-4" />{copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <DialogFooter><Button onClick={() => setDialog(null)}>Done</Button></DialogFooter>
              </div>
            ) : (
              <form className={form} onSubmit={createLink}>
                <fieldset disabled={busy} className={form}>
                  <div className={field}>
                    <Label htmlFor="link-role">Role</Label>
                    <Select id="link-role" className="w-full" value={inviteRole} onValueChange={(nextValue) => setInviteRole(nextValue as RoleCode)}>
                      <option value="">Member</option>{roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className={field}>
                      <Label htmlFor="link-uses">Maximum uses</Label>
                      <Input id="link-uses" type="number" min={1} max={1000} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} required />
                    </div>
                    <div className={field}>
                      <Label htmlFor="link-expiry">Expires in</Label>
                      <Select id="link-expiry" className="w-full" value={expiresDays} onValueChange={(nextValue) => setExpiresDays(Number(nextValue))}>
                        {[3, 7, 14, 30].map((days) => <option key={days} value={days}>{days} days</option>)}
                      </Select>
                    </div>
                  </div>
                  <div className={field}>
                    <Label htmlFor="link-note">Note (optional)</Label>
                    <Input id="link-note" value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                </fieldset>
                {formError}
                <DialogFooter>{cancel}<Button type="submit" loading={busy}>Create link</Button></DialogFooter>
              </form>
            )}
          </>
        )}

        {dialog === "edit" && editingUser && (
          <>
            <DialogHeader><DialogTitle>Edit user</DialogTitle><DialogDescription className="break-words">{editingUser.email}</DialogDescription></DialogHeader>
            <form className={form} onSubmit={saveUser}>
              <fieldset disabled={busy} className={form}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className={field}>
                    <Label htmlFor="edit-name">Full name</Label>
                    <Input id="edit-name" maxLength={150} required value={editingUser.full_name} onChange={(e) => setEditingUser({ ...editingUser, full_name: e.target.value })} />
                  </div>
                  <div className={field}>
                    <Label htmlFor="edit-phone">Phone</Label>
                    <Input id="edit-phone" type="tel" maxLength={50} value={editingUser.phone || ""} onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })} />
                  </div>
                </div>
                {!editingUser.is_payee_only && (
                  <RoleOptions value={selectedRoles} onChange={setSelectedRoles} />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="-ml-3 px-3 text-muted-foreground"
                  onClick={() => { setDialog(null); void toggleStatus(editingUser); }}
                >
                  {editingUser.status === "ACTIVE" ? "Deactivate" : "Activate"}
                </Button>
              </fieldset>
              {formError}
              <DialogFooter>{cancel}<Button type="submit" loading={busy}>Save changes</Button></DialogFooter>
            </form>
          </>
        )}

        {dialog === "delete" && (
          <>
            <DialogHeader><DialogTitle>Delete invitation link?</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">The link will stop working. This can&apos;t be undone.</p>
            {formError}
            <DialogFooter>{cancel}<Button variant="destructive" loading={busy} onClick={deleteInvite}>Delete link</Button></DialogFooter>
          </>
        )}
      </Dialog>
    </AppLayout>
  );
}
