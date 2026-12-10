"use client";

import { useRef, useState } from "react";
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

type BanExpiry = "none" | "7" | "30";

const banExpirySeconds: Record<BanExpiry, number | undefined> = {
  none: undefined,
  "7": 604800,
  "30": 2592000,
};

const banExpiryLabels: Record<BanExpiry, string> = {
  none: "No expiry",
  "7": "7 days",
  "30": "30 days",
};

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
}: {
  account: AccountDetail;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();
  const actorId = sessionData?.user.id ?? "";
  const actorReady = actorId.length > 0;

  const [banReason, setBanReason] = useState("");
  const [banExpiry, setBanExpiry] = useState<BanExpiry>("none");
  const [banConfirmOpen, setBanConfirmOpen] = useState(false);
  const banCancelRef = useRef<HTMLButtonElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState("");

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
    mutationFn: async (action: AccountActionRequest) =>
      unwrap(await action.execute()),
    onSuccess: (_data, variables) => {
      toast.success(variables.successMessage);
      if (variables.kind === "ban") {
        setBanReason("");
        setBanExpiry("none");
      }
      if (variables.kind === "impersonate") {
        window.location.href = "/";
      }
    },
    onError: (error) => toast.error(error.message),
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

  const deleteEmailMatches =
    deleteEmail.trim().toLowerCase() === account.email.trim().toLowerCase();

  const impactSummary = account.deletionImpact
    ? formatDeletionImpact(account.deletionImpact)
    : null;

  return (
    <div className="space-y-6">
      {isPending && pendingKind && (
        <p role="status" className="text-sm text-muted-foreground">
          {pendingLabels[pendingKind]}
        </p>
      )}
      <section>
        <h3 className="font-semibold">Role</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {isAdmin ? "Admin role" : "Regular user role"} ·{" "}
          {account.studentProfile
            ? "has a student profile"
            : "no student profile yet"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!guards.canDemote || !actorReady || isPending}
                >
                  {actionLabel("demote", "Demote to regular user")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Demote this admin?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will lose admin access and will no longer be
                    able to open admin pages or manage accounts. Access already
                    granted to an existing session can take a few minutes to
                    end.{" "}
                    {account.studentProfile
                      ? "After demotion it keeps its student profile, so it will appear under the Students filter."
                      : "After demotion it will have no student profile, so it will appear under “No profile yet”."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isPending}
                    onClick={() =>
                      mutation.mutate({
                        kind: "demote",
                        successMessage: "Demoted to regular user.",
                        execute: () =>
                          authClient.admin.setRole({
                            userId: account.id,
                            role: "user",
                          }),
                      })
                    }
                  >
                    {actionLabel("demote", "Demote to regular user")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={!guards.canPromote || !actorReady || isPending}
                >
                  {actionLabel("promote", "Promote to admin")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Promote this account to admin?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will gain full registrar access, including
                    access to admin pages and account controls.{" "}
                    {account.studentProfile
                      ? "It has a student profile: after promotion it will be an Admin with a student profile and will no longer appear under the Students filter. Its profile and requests remain."
                      : "It has no student profile yet."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isPending}
                    onClick={() =>
                      mutation.mutate({
                        kind: "promote",
                        successMessage: "Promoted to admin.",
                        execute: () =>
                          authClient.admin.setRole({
                            userId: account.id,
                            role: "admin",
                          }),
                      })
                    }
                  >
                    {actionLabel("promote", "Promote to admin")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {roleDisabledReason && (
            <p className="text-sm text-muted-foreground">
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
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={isPending}>
                  {actionLabel("unban", "Unban account")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Unban this account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This account will be able to sign in again.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isPending}
                    onClick={() =>
                      mutation.mutate({
                        kind: "unban",
                        successMessage: "Account unbanned.",
                        execute: () =>
                          authClient.admin.unbanUser({
                            userId: account.id,
                          }),
                      })
                    }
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
                setBanConfirmOpen(true);
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label="Ban reason (optional)"
                  placeholder="Ban reason (optional)"
                  className="min-w-48 flex-1"
                  value={banReason}
                  disabled={!guards.canBan || !actorReady || isPending}
                  onChange={(event) => setBanReason(event.target.value)}
                />
                <Select
                  value={banExpiry}
                  disabled={!guards.canBan || !actorReady || isPending}
                  onValueChange={(value) => setBanExpiry(value as BanExpiry)}
                >
                  <SelectTrigger aria-label="Ban expiry" className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No expiry</SelectItem>
                    <SelectItem value="7">7 days</SelectItem>
                    <SelectItem value="30">30 days</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!guards.canBan || !actorReady || isPending}
                >
                  {actionLabel("ban", "Ban account")}
                </Button>
                {guards.banDisabledReason && (
                  <p className="text-sm text-muted-foreground">
                    {guards.banDisabledReason}
                  </p>
                )}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Banning blocks new sign-ins right away. An existing session can
                take a few minutes to end.
              </p>
            </form>
            <AlertDialog open={banConfirmOpen} onOpenChange={setBanConfirmOpen}>
              <AlertDialogContent
                onOpenAutoFocus={(event) => {
                  event.preventDefault();
                  banCancelRef.current?.focus();
                }}
              >
                <AlertDialogHeader>
                  <AlertDialogTitle>Ban this account?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {account.name} ({account.email}) will be blocked from
                    signing in. Reason:{" "}
                    {banReason.trim() ? banReason.trim() : "No reason given."}{" "}
                    Expiry: {banExpiryLabels[banExpiry]}. Banning blocks new
                    sign-ins right away; an existing session can take a few
                    minutes to end.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel ref={banCancelRef}>
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isPending}
                    onClick={() =>
                      mutation.mutate({
                        kind: "ban",
                        successMessage: "Account banned.",
                        execute: () =>
                          authClient.admin.banUser({
                            userId: account.id,
                            banReason: banReason.trim() || undefined,
                            banExpiresIn: banExpirySeconds[banExpiry],
                          }),
                      })
                    }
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
        <h3 className="font-semibold">Session</h3>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                disabled={!guards.canImpersonate || !actorReady || isPending}
              >
                {actionLabel("impersonate", "Impersonate")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  View the app as this person?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  You will view the app as {account.name} ({account.email}).
                  This creates a temporary session recorded against your admin
                  account.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={isPending}
                  onClick={() =>
                    mutation.mutate({
                      kind: "impersonate",
                      successMessage: "Impersonating this account.",
                      execute: () =>
                        authClient.admin.impersonateUser({
                          userId: account.id,
                        }),
                    })
                  }
                >
                  {actionLabel("impersonate", "Impersonate")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {guards.impersonateDisabledReason && (
            <p className="text-sm text-muted-foreground">
              {guards.impersonateDisabledReason}
            </p>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                disabled={!guards.canRevoke || !actorReady || isPending}
              >
                {actionLabel("revoke", "Revoke all sessions")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Revoke all sessions?</AlertDialogTitle>
                <AlertDialogDescription>
                  This revokes their sessions. They will need to sign in again,
                  and an existing session can take a few minutes to sign out.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={isPending}
                  onClick={() =>
                    mutation.mutate({
                      kind: "revoke",
                      successMessage: "All sessions revoked.",
                      execute: () =>
                        authClient.admin.revokeUserSessions({
                          userId: account.id,
                        }),
                    })
                  }
                >
                  {actionLabel("revoke", "Revoke all sessions")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {guards.revokeDisabledReason && (
            <p className="text-sm text-muted-foreground">
              {guards.revokeDisabledReason}
            </p>
          )}
        </div>
      </section>

      <section className="border-t pt-6">
        <h3 className="font-semibold text-destructive">Danger zone</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Permanently remove this login and its sessions, student profile and
          notifications, requests and their items, payments and payment events,
          and pickup appointments. This cannot be undone.
        </p>
        {impactSummary && (
          <p className="mt-2 text-sm font-medium">{impactSummary}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="destructive"
            disabled={!guards.canDelete || !actorReady || isPending}
            onClick={() => setDeleteOpen(true)}
          >
            {actionLabel("delete", "Delete account")}
          </Button>
          {guards.deleteDisabledReason && (
            <p className="text-sm text-muted-foreground">
              {guards.deleteDisabledReason}
            </p>
          )}
        </div>
        <Dialog
          open={deleteOpen}
          onOpenChange={(open) => {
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
                <p className="text-sm font-medium">{impactSummary}</p>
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
                value={deleteEmail}
                disabled={isPending}
                onChange={(event) => setDeleteEmail(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Type <span className="font-mono">{account.email}</span> exactly
                to enable deletion.
              </p>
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
                className="bg-destructive text-white hover:bg-destructive/90"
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
