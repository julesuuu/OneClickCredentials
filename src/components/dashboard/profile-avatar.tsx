"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useUploadThing } from "@/utils/uploadthing";
import { updateProfileImage } from "@/app/(student)/dashboard/profile/image-actions";

interface ProfileAvatarProps {
  image: string | null;
  name: string;
}

export function ProfileAvatar({ image, name }: ProfileAvatarProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(image);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("");
  const { startUpload } = useUploadThing("profileImage");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setStatus("Uploading profile picture.");

    try {
      const result = await startUpload([file]);
      const url = result?.[0]?.ufsUrl;

      if (!url) {
        throw new Error("Upload failed");
      }

      const saved = await updateProfileImage(url);
      if (!saved.success) {
        throw new Error(saved.error ?? "Failed to save image");
      }

      setImageUrl(url);
      setStatus("Profile picture updated.");
      router.refresh();
      toast.success("Profile picture updated");
    } catch (error) {
      console.error("Profile image upload failed", error);
      const message =
        error instanceof Error ? error.message : "Failed to upload image";
      setStatus(`${message}.`);
      toast.error(message);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="relative flex shrink-0 flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        aria-busy={uploading}
        className="relative flex size-16 cursor-pointer items-center justify-center rounded-full bg-primary/10 text-primary-text outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        aria-label={`Upload profile picture for ${name}`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt=""
            width={64}
            height={64}
            sizes="64px"
            className="size-16 rounded-full object-cover"
          />
        ) : (
          <span aria-hidden className="text-2xl font-bold uppercase">
            {name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </span>
        )}
        <span className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full border bg-card text-foreground">
          {uploading ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Camera className="size-3.5" />
          )}
        </span>
      </button>
      <span className="text-xs font-medium text-muted-foreground">
        Change photo
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {status}
      </span>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
