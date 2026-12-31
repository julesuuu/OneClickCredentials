"use client";

import { Camera } from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import {
  photoFileError,
  PROFILE_PHOTO_MB,
  PROFILE_PHOTO_MEGAPIXELS,
  PROFILE_PHOTO_TYPES,
} from "@/lib/profile-photo";

interface ProfileAvatarProps {
  image: string | null;
  name: string;
  uploadsEnabled: boolean;
}

export function ProfileAvatar({ image, name, uploadsEnabled }: ProfileAvatarProps) {
  const router = useRouter();
  const { refetch: refetchSession } = authClient.useSession();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);
  const initials = image
    ? ""
    : name.trim().split(/\s+/).slice(0, 2)
        .map((part) => Array.from(part)[0])
        .join("")
        .toUpperCase();
  const photoLabel = `Change profile photo for ${name}`;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  function selectPhoto(file?: File) {
    const problem = file ? photoFileError(file) : null;
    setLoaded(false);
    setError(problem);
    setPreview(file && !problem ? { file, url: URL.createObjectURL(file) } : null);
  }

  function close() {
    setOpen(false);
    selectPhoto();
    setSignIn(false);
  }

  function photoSaved() {
    close();
    toast.success("Profile photo updated");
    // The account menu reads the cached session independently of the page.
    void refetchSession({ query: { disableCookieCache: true } });
    router.refresh();
  }

  async function save() {
    if (!uploadsEnabled || !preview || !loaded || saving) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/profile-photo", {
        method: "POST",
        headers: { "Content-Type": preview.file.type },
        body: preview.file,
      });
      if (!response.ok) {
        setSignIn(response.status === 401);
        setError(response.status === 401
          ? "Sign in again to change your photo."
          : response.status === 409
            ? "Your photo changed. Refresh your profile before trying again."
            : [400, 413, 415].includes(response.status)
              ? "We couldn’t verify this photo. Choose a different image."
              : "Couldn’t save your photo. Refresh your profile and try again.");
        return;
      }
      photoSaved();
    } catch {
      setError("Couldn’t upload your photo. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!saving) {
          if (value) setOpen(true);
          else close();
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={initials ? `${initials}: ${photoLabel}` : photoLabel}
          className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-full bg-sidebar-primary/10 text-sidebar-primary outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {image ? (
            <Image
              src={image}
              unoptimized
              alt=""
              width={256}
              height={256}
              className="size-16 rounded-full object-cover"
            />
          ) : (
            <span aria-hidden className="text-2xl font-bold">
              {initials}
            </span>
          )}
          <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border bg-card text-foreground">
            <Camera className="size-3.5" />
          </span>
        </button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Change profile photo</DialogTitle>
          <DialogDescription>
            {uploadsEnabled ? (
              <>
                Choose a JPG, PNG, or WebP up to {PROFILE_PHOTO_MB} MB and{" "}
                {PROFILE_PHOTO_MEGAPIXELS} megapixels. You can preview it before saving.
              </>
            ) : "Photo uploads are temporarily unavailable."}
          </DialogDescription>
        </DialogHeader>
        {preview && (
          <Image
            key={preview.url}
            src={preview.url}
            unoptimized
            width={144}
            height={144}
            alt="New profile photo preview"
            className="mx-auto size-36 rounded-full object-cover"
            onLoad={() => setLoaded(true)}
            onError={() => {
              selectPhoto();
              setError("Can’t preview this image. Choose a different file, such as a JPG or PNG.");
            }}
          />
        )}
        <input
          ref={input}
          type="file"
          hidden
          accept={PROFILE_PHOTO_TYPES.join(",")}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) selectPhoto(file);
            event.target.value = "";
          }}
        />
        {uploadsEnabled && !signIn && (
          <Button
            type="button"
            variant={preview ? "outline" : "default"}
            disabled={saving}
            onClick={() => input.current?.click()}
          >
            {preview ? "Choose another photo" : "Choose photo"}
          </Button>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive-text">
            {error}
          </p>
        )}
        <DialogFooter className="sm:flex-col-reverse [&>*]:w-full">
          <Button type="button" variant="outline" onClick={close} disabled={saving}>
            Cancel
          </Button>
          {signIn ? (
            <Button asChild>
              <Link href="/auth/sign-in">Sign in</Link>
            </Button>
          ) : (
            uploadsEnabled && preview && (
              <Button type="button" onClick={save} disabled={saving || !loaded} aria-live="polite">
                {saving ? "Saving…" : error ? "Try again" : "Save photo"}
              </Button>
            )
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
