"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogLayout,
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
import { accountQueryKeys } from "@/lib/account-query-keys";
import type { AccountActor } from "@/lib/account-permissions";
import { cn } from "@/lib/utils";
import { updateWorkspaceParams } from "../workspace-links";

const unwrap = <T,>(res: {
  data?: T;
  error?: { message?: string } | null;
}): T | undefined => {
  if (res.error)
    throw new Error(res.error.message ?? "Could not create this account.");
  return res.data;
};

type CreatableRole = "user" | "admin";

interface CreateAccountValues {
  name: string;
  email: string;
  password: string;
  role: CreatableRole;
}

function generateTemporaryPassword(length = 16): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join(
    "",
  );
}

export function CreateAccountDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
  viewer,
  layout = "default",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  viewer: AccountActor;
  layout?: DialogLayout;
}) {
  const client = useQueryClient();
  const isSuperadminViewer = viewer.role === "superadmin";
  const isWideForm = layout === "wide-form";
  const [role, setRole] = useState<CreatableRole>("user");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    form?: string;
  }>({});

  const resetForm = () => {
    setRole("user");
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setCopied(false);
    setFieldErrors({});
  };
  const isDirty =
    role !== "user" ||
    name.length > 0 ||
    email.length > 0 ||
    password.length > 0;

  const mutation = useMutation({
    mutationFn: async (values: CreateAccountValues) => {
      // The approved role is explicit and top-level (never inside data):
      // admins create regular users only; superadmins may pick user/admin.
      const approvedRole: CreatableRole = isSuperadminViewer
        ? values.role
        : "user";
      const data = unwrap(
        await authClient.admin.createUser({
          name: values.name,
          email: values.email,
          password: values.password,
          role: approvedRole,
          data: { emailVerified: true },
        }),
      );
      return { id: data?.user.id, role: approvedRole };
    },
    onSuccess: async ({ id: newId, role: createdRole }) => {
      toast.success(
        createdRole === "admin"
          ? "Account created — an admin with no student profile yet."
          : "Student account created. The student can complete their profile after signing in.",
        newId
          ? {
              action: {
                label: "View new account",
                onClick: () => updateWorkspaceParams({ account: newId }, true),
              },
            }
          : undefined,
      );
      await client.invalidateQueries({
        queryKey: [...accountQueryKeys.listRoot(viewer)],
      });
      resetForm();
      onOpenChange(false);
    },
    onError: (error) => {
      const message = error.message;
      if (/password/i.test(message)) {
        setFieldErrors({
          password: `${message} Use at least 8 characters.`,
        });
      } else if (/e-?mail|already|exists|registered|duplicate/i.test(message)) {
        setFieldErrors({
          email:
            "An account with this email may already exist. Use a different email or find the existing account in Accounts.",
        });
      } else {
        setFieldErrors({ form: message });
      }
    },
  });
  const isPending = mutation.isPending;

  useEffect(() => {
    if (open && !isPending && (fieldErrors.name || fieldErrors.email || fieldErrors.password)) {
      formRef.current?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
    }
  }, [open, isPending, fieldErrors]);

  const handleOpenChange = (next: boolean) => {
    if (isPending) return;
    if (!next && isDirty) {
      setDiscardOpen(true);
      return;
    }
    if (!next) resetForm();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        layout={layout}
        className={
          isWideForm
            ? undefined
            : "max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain"
        }
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader className="pr-12">
          <DialogTitle>Create account</DialogTitle>
          <DialogDescription className="max-w-prose">
            {isSuperadminViewer && role === "admin"
              ? "This creates an admin with no student profile. The person completes onboarding after sign-in."
              : "The student completes their profile after signing in."}
          </DialogDescription>
        </DialogHeader>
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (isPending) return;
            const errors: typeof fieldErrors = {};
            if (!name.trim()) errors.name = "Enter the account display name.";
            if (!email.trim()) errors.email = "Enter the person's email.";
            else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()))
              errors.email = "Enter a valid email address.";
            if (password.length < 8)
              errors.password = "Use at least 8 characters.";
            setFieldErrors(errors);
            if (Object.keys(errors).length > 0) return;
            mutation.mutate({
              name: name.trim(),
              email: email.trim(),
              password,
              role,
            });
          }}
          className="flex min-w-0 flex-col gap-4"
        >
          <div
            className={cn(
              "grid gap-4",
              isWideForm && "md:grid-cols-2 md:gap-6",
            )}
          >
            <div className="min-w-0 space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="create-account-name"
                  className={isWideForm ? "md:min-h-8" : undefined}
                >
                  Account display name
                </Label>
                <Input
                  id="create-account-name"
                  autoComplete="off"
                  required
                  aria-invalid={fieldErrors.name ? true : undefined}
                  aria-describedby={
                    fieldErrors.name ? "create-account-name-error" : undefined
                  }
                  value={name}
                  disabled={isPending}
                  onChange={(event) => setName(event.target.value)}
                />
                {fieldErrors.name && (
                  <p
                    id="create-account-name-error"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.name}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-account-email">Email</Label>
                <Input
                  id="create-account-email"
                  type="email"
                  autoComplete="off"
                  required
                  aria-invalid={fieldErrors.email ? true : undefined}
                  aria-describedby={
                    fieldErrors.email
                      ? "create-account-email-help create-account-email-error"
                      : "create-account-email-help"
                  }
                  value={email}
                  disabled={isPending}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <p
                  id="create-account-email-help"
                  className="text-sm text-muted-foreground"
                >
                  We’ll mark this email verified — double-check it belongs to
                  this person.
                </p>
                {fieldErrors.email && (
                  <p
                    id="create-account-email-error"
                    className="text-sm text-destructive"
                  >
                    {fieldErrors.email}
                  </p>
                )}
              </div>
              {isSuperadminViewer && (
                <div className="space-y-2">
                  <Label htmlFor="create-account-role">Account role</Label>
                  <Select
                    value={role}
                    disabled={isPending}
                    onValueChange={(value) => setRole(value as CreatableRole)}
                  >
                    <SelectTrigger
                      id="create-account-role"
                      aria-label="Account role"
                      aria-describedby="create-account-role-help"
                      className="min-h-11 w-full sm:h-8"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" align="start">
                      <SelectItem value="user">Student</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <p
                    id="create-account-role-help"
                    className="text-sm text-muted-foreground"
                  >
                    Admins get full registrar access. Superadmin accounts are
                    provisioned separately and cannot be created here.
                  </p>
                </div>
              )}
            </div>
            <div
              className={cn(
                "min-w-0 space-y-2",
                isWideForm && "md:border-l md:pl-6",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="create-account-password">
                  Temporary password
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  className={cn(
                    "min-h-11 sm:h-8",
                    isWideForm && "md:min-h-8",
                  )}
                  disabled={isPending}
                  aria-pressed={showPassword}
                  aria-controls="create-account-password"
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? "Hide" : "Show"}
                </Button>
              </div>
              <Input
                id="create-account-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={
                  fieldErrors.password
                    ? "create-account-password-help create-account-password-error"
                    : "create-account-password-help"
                }
                value={password}
                disabled={isPending}
                onChange={(event) => setPassword(event.target.value)}
              />
              <p
                id="create-account-password-help"
                className="text-sm text-muted-foreground"
              >
                At least 8 characters. Give it to the person directly or by
                phone — not in an email or chat they keep — and ask them to
                change it at first sign-in. Copy it before closing — it won’t be
                shown again after creation.
              </p>
              {fieldErrors.password && (
                <p
                  id="create-account-password-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.password}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 max-w-full whitespace-normal sm:min-h-8"
                  disabled={isPending}
                  onClick={() => {
                    if (
                      password &&
                      !window.confirm(
                        "Replace the current password with a generated one?",
                      )
                    )
                      return;
                    setPassword(generateTemporaryPassword());
                    setShowPassword(true);
                    setCopied(false);
                  }}
                >
                  Generate a strong password
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 max-w-full whitespace-normal sm:min-h-8"
                  disabled={isPending || !password}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(password);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1600);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? "Copied" : "Copy password"}
                </Button>
              </div>
            </div>
          </div>
          {fieldErrors.form && (
            <p role="alert" className="text-sm text-destructive">
              {fieldErrors.form}
            </p>
          )}
          {isPending && (
            <p role="status" className="text-sm text-muted-foreground">
              Creating account… please wait.
            </p>
          )}
          <DialogFooter className="max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating…" : "Create account"}
            </Button>
          </DialogFooter>
        </form>
        <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
          <AlertDialogContent className="grid-cols-[minmax(0,1fr)]">
            <AlertDialogHeader>
              <AlertDialogTitle>Discard account details?</AlertDialogTitle>
              <AlertDialogDescription>
                You’ll lose the details and password you entered. No account will be created.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="max-md:[&_button]:max-w-full max-md:[&_button]:whitespace-normal">
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  resetForm();
                  onOpenChange(false);
                }}
              >
                Discard
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
