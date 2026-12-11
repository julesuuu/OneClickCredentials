"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { authClient } from "@/lib/auth-client";
import { updateWorkspaceParams } from "../workspace-links";

const unwrap = <T,>(res: {
  data?: T;
  error?: { message?: string } | null;
}): T | undefined => {
  if (res.error)
    throw new Error(res.error.message ?? "Could not create this account.");
  return res.data;
};

interface CreateAccountValues {
  name: string;
  email: string;
  password: string;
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
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    form?: string;
  }>({});

  const resetForm = () => {
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setCopied(false);
    setFieldErrors({});
  };
  const isDirty = name.length > 0 || email.length > 0 || password.length > 0;

  const mutation = useMutation({
    mutationFn: async (values: CreateAccountValues) => {
      const data = unwrap(
        await authClient.admin.createUser({
          name: values.name,
          email: values.email,
          password: values.password,
          data: { emailVerified: true },
        }),
      );
      return data?.user.id;
    },
    onSuccess: async (newId) => {
      toast.success(
        "Account created — a regular user with no student profile yet.",
        newId
          ? {
              action: {
                label: "View new account",
                onClick: () => updateWorkspaceParams({ account: newId }, true),
              },
            }
          : undefined,
      );
      await client.invalidateQueries({ queryKey: ["admin-accounts"] });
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

  const handleOpenChange = (next: boolean) => {
    if (isPending) return;
    if (!next && isDirty) {
      if (
        !window.confirm(
          "Discard this new account form? The typed details and password will be lost.",
        )
      )
        return;
    }
    if (!next) resetForm();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-3rem)] flex-col">
        <DialogHeader>
          <DialogTitle>Create account</DialogTitle>
          <DialogDescription>
            This creates a regular user with no student profile. Promote
            separately if needed; the person completes onboarding after sign-in.
          </DialogDescription>
        </DialogHeader>
        <form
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
            });
          }}
          className="flex min-h-0 flex-col gap-4"
        >
          <div className="-m-1 min-h-0 space-y-4 overflow-y-auto p-1">
            <div className="space-y-2">
              <Label htmlFor="create-account-name">Account display name</Label>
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
                We’ll mark this email verified — double-check it belongs to this
                person.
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
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="create-account-password">
                  Temporary password
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 sm:h-8"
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
                  className="min-h-11 sm:h-8"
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
                  className="min-h-11 sm:h-8"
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
          </div>
          <DialogFooter>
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
      </DialogContent>
    </Dialog>
  );
}
