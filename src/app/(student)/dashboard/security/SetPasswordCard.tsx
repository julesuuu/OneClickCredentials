"use client";

import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setPassword } from "./actions";

export function SetPasswordCard() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = isSubmitting || refreshing;
  const confirmation = useRef<HTMLInputElement>(null);
  const [mismatch, setMismatch] = useState(false);

  function clearPasswordErrors() {
    setMismatch(false);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    setError(null);

    if (newPassword !== confirmPassword) {
      setMismatch(true);
      confirmation.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await setPassword(newPassword);

      if (!result.success) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Password set. You can now use it to sign in.");
      if (form.contains(document.activeElement)) {
        document.getElementById("security-heading")?.focus();
      }
      startRefresh(() => router.refresh());
    } catch {
      const message = "Unable to set your password. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="text-lg md:text-xl">Set password</CardTitle>
        <CardDescription>
          Add a password so you can sign in with email and enable two-factor
          authentication.
        </CardDescription>
      </CardHeader>
      <form method="post" onSubmit={handleSubmit}>
        <CardContent className="grid gap-4 pb-4">
          <div className="grid gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              name="newPassword"
              readOnly={busy}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                clearPasswordErrors();
              }}
              minLength={8}
              maxLength={128}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="confirm-password">Confirm password</Label>
            <Input
              ref={confirmation}
              id="confirm-password"
              name="confirmPassword"
              readOnly={busy}
              aria-invalid={mismatch}
              aria-describedby={mismatch ? "password-mismatch" : undefined}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                clearPasswordErrors();
              }}
              minLength={8}
              maxLength={128}
              required
            />
            {mismatch && (
              <p id="password-mismatch" role="alert" className="text-sm text-destructive-text">
                Passwords do not match. Enter the same password in both fields.
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </CardContent>
        <CardFooter className="justify-end">
          <Button type="submit" aria-disabled={busy} aria-live="polite">
            {busy && (
              <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
            )}
            {busy ? "Saving…" : "Save password"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
