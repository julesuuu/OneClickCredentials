"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Camera, Loader2, User } from "lucide-react";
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
  const { startUpload } = useUploadThing("profileImage");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);

    try {
      const result = await startUpload([file], {});
      const url = result?.[0]?.ufsUrl;

      if (!url) {
        throw new Error("Upload failed");
      }

      const saved = await updateProfileImage(url);
      if (!saved.success) {
        throw new Error(saved.error ?? "Failed to save image");
      }

      setImageUrl(url);
      router.refresh();
      toast.success("Profile picture updated");
    } catch (error) {
      console.error("Profile image upload failed", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to upload image",
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        aria-busy={uploading}
        className="group relative flex size-24 items-center justify-center overflow-hidden rounded-full border bg-muted"
        aria-label={`Upload profile picture for ${name}`}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            width={96}
            height={96}
            className="size-24 object-cover"
            unoptimized
          />
        ) : (
          <User className="size-12 text-muted-foreground" aria-hidden />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-busy:opacity-100">
          {uploading ? (
            <Loader2 className="size-5 animate-spin text-white" />
          ) : (
            <Camera className="size-5 text-white" />
          )}
        </span>
      </button>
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
