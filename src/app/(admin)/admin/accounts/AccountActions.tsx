"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { authClient } from "@/lib/auth-client";
import { evaluateAccountGuards, formatDeletionImpact } from "./account-types";
import type { AccountDetail } from "./account-types";

type AccountActionKind =
  | "promote"
  | "demote"
  | "ban"
  | "unban"
  | "impersonate"
  | "revoke"
  | "delete";

interface AccountActionRequest {
  kind: AccountActionKind;
  successMessage: string;
  execute: () => Promise<{
    data?: unknown;
    error?: { message?: string } | null;
  }>;
}

const unwrap = (res: {
  data?: unknown;
  error?: { message?: string } | null;
}) => {
  if (res.error)
    throw new Error(res.error.message ?? "Could not complete this action.");
  return res.data;
};

type BanExpiry = "none" | "1" | "7" | "14" | "30" | "90";

const banExpirySeconds: Record<BanExpiry, number | undefined> = {
  none: undefined,
  "1": 86400,
  "7": 604800,
  "14": 1209600,
  "30": 2592000,
  "90": 7776000,
};

const banExpiryLabels: Record<BanExpiry, string> = {
  none: "No expiry",
  "1": "1 day",
  "7": "7 days",
  "14": "14 days",
  "30": "30 days",
  "90": "90 days",
};

function focusCancelOnOpen(event: {
  preventDefault: () => void;
  target: unknown;
}) {
  event.preventDefault();
  const target = event.target as HTMLElement | null;
  target
    ?.closest('[data-slot="alert-dialog-content"]')
    ?.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-cancel"]')
    ?.focus();
}

const pendingLabels: Record<AccountActionKind, string> = {
  promote: "Promoting to admin…",
  demote: "Demoting to regular user…",
  ban: "Banning account…",
  unban: "Unbanning account…",
  impersonate: "Starting impersonation…",
  revoke: "Revoking sessions…",
  delete: "Deleting account…",
};

export function AccountActions({
  account,
  onClose,
  exitViewAfterRoleChange = false,
}: {
  account: AccountDetail;
  onClose: () => void;
  exitViewAfterRoleChange?: boolean;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();
  const actorId = sessionData?.user.id ?? "";
  const actorReady = actorId.length > 0;

  const [banReason, setBanReason] = useState("");
  const [banExpiry, setBanExpiry] = useState<BanExpiry>("none");
  const [banConfirmOpen, setBanConfirmOpen] = useState(false);
  const [banNoReasonAck, setBanNoReasonAck] = useState(false);
  const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);
  const [unbanOpen, setUnbanOpen] = useState(false);
  const [impersonateOpen, setImpersonateOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState("");

  const displayName = account.studentProfile?.fullName ?? account.name;

  const isAdmin = account.role === "admin";
  const guards = evaluateAccountGuards({
    actorId,
    targetId: account.id,
    targetIsAdmin: isAdmin,
    adminCount: account.adminCount,
  });
  const roleDisabledReason = isAdmin
    ? guards.demoteDisabledReason
    : guards.promoteDisabledReason;

  const mutation = useMutation({
    mutationFn: async (action: AccountActionRequest) => {
      setOutcome(null);
      setActionError(null);
      return unwrap(await action.execute());
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.successMessage);
      setOutcome(variables.successMessage);
      setRoleConfirmOpen(false);
      setUnbanOpen(false);
      setImpersonateOpen(false);
      setRevokeOpen(false);
      setBanConfirmOpen(false);
      if (variables.kind === "ban") {
        setBanReason("");
        setBanExpiry("none");
        setBanNoReasonAck(false);
      }
      if (variables.kind === "impersonate") {
        try {
          sessionStorage.setItem("impersonation-arrival", "1");
        } catch {
          // arrival notice is best-effort; the bar itself identifies the mode
        }
        window.location.href = "/";
      }
    },
    onError: (error) => {
      toast.error(error.message);
      setActionError(error.message);
    },
    onSettled: async (_data, error, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-accounts"] }),
        client.invalidateQueries({
          queryKey: ["admin-account", account.id],
        }),
        client.invalidateQueries({ queryKey: ["admin-lookup"] }),
      ]);
      router.refresh();
      if (!error && variables?.kind === "delete") {
        setDeleteOpen(false);
        setDeleteEmail("");
        onClose();
      }
    },
  });
  const isPending = mutation.isPending;
  const pendingKind = mutation.variables?.kind;
  const actionLabel = (kind: AccountActionKind, normal: string) =>
    isPending && pendingKind === kind ? pendingLabels[kind] : normal;
  const guardedOpenChange =
    (setter: (open: boolean) => void) => (open: boolean) => {
      if (!open && mutation.isPending) return;
      setter(open);
    };
  const confirmError = actionError ? (
    <p role="alert" className="text-sm text-destructive">
      {actionError}
    </p>
  ) : null;
  const needsNoReasonAck = banExpiry === "none" && !banReason.trim();
  const canConfirmBan = !needsNoReasonAck || banNoReasonAck;

  const deleteEmailMatches =
    deleteEmail.trim().toLowerCase() === account.email.trim().toLowerCase();

  const impactSummary = account.deletionImpact
    ? formatDeletionImpact(account.deletionImpact)
    : null;

  return (
    <div className="space-y-6">
      {!actorReady && (
        <p role="status" className="text-sm text-muted-foreground">
          Checking your session…
        </p>
      )}
      {isPending && pendingKind && (
        <p role="status" className="text-sm text-muted-foreground">
          {pendingLabels[pendingKind]}
        </p>
      )}
      {outcome && !isPending && (
        <p role="status" className="rounded-md border px-3 py-2 text-sm">
          {outcome}
        </p>
      )}
      {actionError && !isPending && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive"
        >
          {actionError}
        </p>
      )}
      <section>
        <h3 className="font-semibold">Role</h3>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <AlertDialog
              open={roleConfirmOpen}
              onOpenChange={guardedOpenChange(setRoleConfirmOpen)}
            >
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!guards.canDemote || !actorReady || isPending}
                  aria-describedby={
                    guards.demoteDisabledReason
                      ? "account-role-reason"
                      : undefined
                  }
                >
                  {actionLabel("demote", "Demote to regular user")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Demote this admin?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will lose admin access and will no longer be
                    able to open admin pages or manage accounts. Access already
                    granted to an existing session can take a few minutes to end
                    — if this person must lose access right away, also revoke
                    their sessions below.{" "}
                    {account.studentProfile
                      ? "After demotion it keeps its student profile, so it will still appear under “Has student profile”."
                      : "After demotion it will have no student profile, so it will appear under “No profile yet”."}
                    {exitViewAfterRoleChange &&
                      " With your current list filter, this account will leave the list when you close this dialog."}
                  </AlertDialogDescription>
                  {confirmError}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="outline"
                    disabled={isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "demote",
                        successMessage: "Demoted to regular user.",
                        execute: () =>
                          authClient.admin.setRole({
                            userId: account.id,
                            role: "user",
                          }),
                      });
                    }}
                  >
                    {actionLabel("demote", "Demote to regular user")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <AlertDialog
              open={roleConfirmOpen}
              onOpenChange={guardedOpenChange(setRoleConfirmOpen)}
            >
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!guards.canPromote || !actorReady || isPending}
                  aria-describedby={
                    guards.promoteDisabledReason
                      ? "account-role-reason"
                      : undefined
                  }
                >
                  {actionLabel("promote", "Promote to admin")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Promote this account to admin?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will gain full registrar access, including
                    access to admin pages and account controls.{" "}
                    {account.studentProfile
                      ? "It has a student profile: after promotion it will be an Admin with a student profile — role and profile are independent. Its profile and requests remain."
                      : "It has no student profile yet, so after promotion it will be an Admin with no student profile."}
                    {account.isBanned &&
                      " This account is currently banned and will remain banned after promotion."}
                    {exitViewAfterRoleChange &&
                      " With your current list filter, this account will leave the list when you close this dialog."}
                  </AlertDialogDescription>
                  {confirmError}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="outline"
                    disabled={isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "promote",
                        successMessage: "Promoted to admin.",
                        execute: () =>
                          authClient.admin.setRole({
                            userId: account.id,
                            role: "admin",
                          }),
                      });
                    }}
                  >
                    {actionLabel("promote", "Promote to admin")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {roleDisabledReason && (
            <p
              id="account-role-reason"
              className="text-sm text-muted-foreground"
            >
              {roleDisabledReason}
            </p>
          )}
        </div>
      </section>

      <section>
        <h3 className="font-semibold">Access</h3>
        {account.isBanned ? (
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-sm">
                {account.banReason?.trim()
                  ? account.banReason
                  : "No reason given."}
              </p>
              <p className="mt-1 font-mono text-sm tabular-nums text-muted-foreground">
                {account.banExpires
                  ? `Until ${format(new Date(account.banExpires), "MMM d, yyyy")}`
                  : "No expiry."}
              </p>
            </div>
            <AlertDialog
              open={unbanOpen}
              onOpenChange={guardedOpenChange(setUnbanOpen)}
            >
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={isPending}>
                  {actionLabel("unban", "Unban account")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Unban this account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will be able to sign in again.
                  </AlertDialogDescription>
                  {confirmError}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "unban",
                        successMessage: "Account unbanned.",
                        execute: () =>
                          authClient.admin.unbanUser({
                            userId: account.id,
                          }),
                      });
                    }}
                  >
                    {actionLabel("unban", "Unban account")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : (
          <>
            <form
              className="mt-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!guards.canBan || !actorReady || isPending) return;
                setBanNoReasonAck(false);
                setBanConfirmOpen(true);
              }}
            >
              <div className="space-y-2">
                <div>
                  <Label htmlFor="ban-reason">Ban reason (optional)</Label>
                  <Textarea
                    id="ban-reason"
                    aria-label="Ban reason (optional)"
                    placeholder="Reason shown on this account’s record"
                    className="mt-1"
                    rows={2}
                    value={banReason}
                    disabled={!guards.canBan || !actorReady || isPending}
                    onChange={(event) => setBanReason(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="ban-expiry">Ban expiry</Label>
                    <Select
                      value={banExpiry}
                      disabled={!guards.canBan || !actorReady || isPending}
                      onValueChange={(value) =>
                        setBanExpiry(value as BanExpiry)
                      }
                    >
                      <SelectTrigger
                        id="ban-expiry"
                        aria-label="Ban expiry"
                        className="min-h-11 w-40 sm:h-8"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No expiry</SelectItem>
                        <SelectItem value="1">1 day</SelectItem>
                        <SelectItem value="7">7 days</SelectItem>
                        <SelectItem value="14">14 days</SelectItem>
                        <SelectItem value="30">30 days</SelectItem>
                        <SelectItem value="90">90 days</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={!guards.canBan || !actorReady || isPending}
                    aria-describedby={
                      guards.banDisabledReason
                        ? "ban-disabled-reason"
                        : undefined
                    }
                  >
                    {actionLabel("ban", "Ban account")}
                  </Button>
                  {guards.banDisabledReason && (
                    <p
                      id="ban-disabled-reason"
                      className="text-sm text-muted-foreground"
                    >
                      {guards.banDisabledReason}
                    </p>
                  )}
                </div>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Banning blocks new sign-ins right away. An existing session can
                take a few minutes to end — if this person must lose access
                right away, also revoke their sessions.
              </p>
            </form>
            <AlertDialog
              open={banConfirmOpen}
              onOpenChange={guardedOpenChange(setBanConfirmOpen)}
            >
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Ban this account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {displayName} ({account.email}) will be blocked from signing
                    in. Reason:{" "}
                    {banReason.trim() ? banReason.trim() : "No reason given."}{" "}
                    Expiry: {banExpiryLabels[banExpiry]}. Banning blocks new
                    sign-ins right away; an existing session can take a few
                    minutes to end — if this person must lose access right away,
                    also revoke their sessions.
                  </AlertDialogDescription>
                  {confirmError}
                  {needsNoReasonAck && (
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={banNoReasonAck}
                        onChange={(event) =>
                          setBanNoReasonAck(event.target.checked)
                        }
                      />
                      Ban permanently without a reason
                    </label>
                  )}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={isPending || !canConfirmBan}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "ban",
                        successMessage: "Account banned.",
                        execute: () =>
                          authClient.admin.banUser({
                            userId: account.id,
                            banReason: banReason.trim() || undefined,
                            banExpiresIn: banExpirySeconds[banExpiry],
                          }),
                      });
                    }}
                  >
                    {actionLabel("ban", "Ban account")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </section>

      <section>
        <details>
          <summary className="cursor-pointer rounded-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            Session tools
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AlertDialog
              open={impersonateOpen}
              onOpenChange={guardedOpenChange(setImpersonateOpen)}
            >
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!guards.canImpersonate || !actorReady || isPending}
                  aria-describedby={
                    guards.impersonateDisabledReason
                      ? "impersonate-reason"
                      : undefined
                  }
                >
                  {actionLabel("impersonate", "Impersonate")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    View the app as this person?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    You will view the app as {displayName} ({account.email}).
                    This creates a temporary session recorded against your admin
                    account, until you stop impersonating. Do not submit forms
                    or pass challenges as this person.{" "}
                    {account.isBanned
                      ? `This account is currently banned${account.banExpires ? ` until ${format(new Date(account.banExpires), "MMM d, yyyy")}` : ""}.`
                      : "This account is currently active."}{" "}
                    {account.emailVerified
                      ? "Its email is verified."
                      : "Its email is not verified."}
                  </AlertDialogDescription>
                  {confirmError}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="outline"
                    disabled={isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "impersonate",
                        successMessage: "Impersonating this account.",
                        execute: () =>
                          authClient.admin.impersonateUser({
                            userId: account.id,
                          }),
                      });
                    }}
                  >
                    {actionLabel("impersonate", "Impersonate")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {guards.impersonateDisabledReason && (
              <p
                id="impersonate-reason"
                className="text-sm text-muted-foreground"
              >
                {guards.impersonateDisabledReason}
              </p>
            )}
            <AlertDialog
              open={revokeOpen}
              onOpenChange={guardedOpenChange(setRevokeOpen)}
            >
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!guards.canRevoke || !actorReady || isPending}
                  aria-describedby={
                    guards.revokeDisabledReason ? "revoke-reason" : undefined
                  }
                >
                  {actionLabel("revoke", "Revoke all sessions")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
                <AlertDialogHeader>
                  <AlertDialogTitle>Revoke all sessions?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This revokes their sessions. They will need to sign in
                    again, and an existing session can take a few minutes to
                    sign out.
                  </AlertDialogDescription>
                  {confirmError}
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="outline"
                    disabled={isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      mutation.mutate({
                        kind: "revoke",
                        successMessage: "All sessions revoked.",
                        execute: () =>
                          authClient.admin.revokeUserSessions({
                            userId: account.id,
                          }),
                      });
                    }}
                  >
                    {actionLabel("revoke", "Revoke all sessions")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {guards.revokeDisabledReason && (
              <p id="revoke-reason" className="text-sm text-muted-foreground">
                {guards.revokeDisabledReason}
              </p>
            )}
          </div>
        </details>
      </section>

      <section className="border-t pt-6">
        <h3 className="font-semibold text-destructive">Danger zone</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Permanently remove this login and its sessions, student profile and
          notifications, requests and their items, payments and payment events,
          and pickup appointments. This cannot be undone.
        </p>
        {impactSummary && (
          <p className="mt-2 text-sm font-medium whitespace-pre-line tabular-nums">
            {impactSummary}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="destructive"
            disabled={!guards.canDelete || !actorReady || isPending}
            aria-describedby={
              guards.deleteDisabledReason ? "delete-reason" : undefined
            }
            onClick={() => setDeleteOpen(true)}
          >
            {actionLabel("delete", "Delete account")}
          </Button>
          {guards.deleteDisabledReason && (
            <p id="delete-reason" className="text-sm text-muted-foreground">
              {guards.deleteDisabledReason}
            </p>
          )}
        </div>
        <Dialog
          open={deleteOpen}
          onOpenChange={(open) => {
            if (!open && isPending) return;
            setDeleteOpen(open);
            if (!open) setDeleteEmail("");
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete account</DialogTitle>
              <DialogDescription>
                Deleting this account permanently removes its login and
                sessions, any student profile and its notifications, requests
                and their items, payments and payment events, and pickup
                appointments. This cannot be undone and the account cannot be
                restored.
              </DialogDescription>
              {impactSummary && (
                <p className="text-sm font-medium whitespace-pre-line tabular-nums">
                  {impactSummary}
                </p>
              )}
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="delete-account-email">
                Type the account email to confirm
              </Label>
              <Input
                id="delete-account-email"
                placeholder={account.email}
                autoComplete="off"
                aria-describedby="delete-account-email-help"
                aria-invalid={
                  deleteEmail.length > 0 ? !deleteEmailMatches : undefined
                }
                value={deleteEmail}
                disabled={isPending}
                onChange={(event) => setDeleteEmail(event.target.value)}
              />
              <p
                id="delete-account-email-help"
                className="text-sm text-muted-foreground"
              >
                Type <span className="font-mono">{account.email}</span> to
                confirm — case doesn’t matter.
              </p>
              {deleteEmail.length > 0 && !deleteEmailMatches && (
                <p aria-live="polite" className="text-sm text-destructive">
                  Doesn’t match the account email yet.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                disabled={isPending}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteEmail("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                disabled={
                  !guards.canDelete ||
                  !actorReady ||
                  !deleteEmailMatches ||
                  isPending
                }
                onClick={() => {
                  if (!deleteEmailMatches) return;
                  mutation.mutate({
                    kind: "delete",
                    successMessage: "Account deleted.",
                    execute: () =>
                      authClient.admin.removeUser({
                        userId: account.id,
                      }),
                  });
                }}
              >
                {actionLabel("delete", "Delete account")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
    </div>
  );
}
