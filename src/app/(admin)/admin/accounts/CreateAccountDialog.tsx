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
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setFormError(null);
  };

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
      toast.success("Account created.");
      await client.invalidateQueries({ queryKey: ["admin-accounts"] });
      resetForm();
      onOpenChange(false);
      if (newId) updateWorkspaceParams({ account: newId }, true);
    },
    onError: (error) => setFormError(error.message),
  });
  const isPending = mutation.isPending;

  const handleOpenChange = (next: boolean) => {
    if (isPending) return;
    if (!next) resetForm();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create account</DialogTitle>
          <DialogDescription>
            Enter the person&apos;s details and a temporary password for their
            new login.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (isPending) return;
            setFormError(null);
            mutation.mutate({
              name: name.trim(),
              email: email.trim(),
              password,
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="create-account-name">Name</Label>
            <Input
              id="create-account-name"
              autoComplete="name"
              required
              value={name}
              disabled={isPending}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="create-account-email">Email</Label>
            <Input
              id="create-account-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              disabled={isPending}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="create-account-password">
                Temporary password
              </Label>
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 sm:min-h-9"
                disabled={isPending}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? "Hide" : "Show"}
              </Button>
            </div>
            <Input
              id="create-account-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={8}
              required
              aria-describedby="create-account-password-help"
              value={password}
              disabled={isPending}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p
              id="create-account-password-help"
              className="text-sm text-muted-foreground"
            >
              At least 8 characters. Give it to the person directly or by phone
              — not in an email or chat they keep — and ask them to change it at
              first sign-in.
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 sm:min-h-9"
              disabled={isPending}
              onClick={() => {
                setPassword(generateTemporaryPassword());
                setShowPassword(true);
              }}
            >
              Generate a strong password
            </Button>
          </div>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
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
