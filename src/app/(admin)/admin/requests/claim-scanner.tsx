"use client";

import { ScanLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { parseClaimReference } from "@/lib/request-reference";
import { updateWorkspaceParams } from "../workspace-links";
import { findClaimRequest } from "./actions";

function Camera({ onFound }: { onFound: (id: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Starting camera…");

  useEffect(() => {
    const preview = video.current;
    if (!preview) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stopCamera = () => {
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
    };
    const fallback = "Close this window and type the reference in Search requests.";

    async function start(player: HTMLVideoElement) {
      try {
        const { default: decode } = await import("jsqr");
        if (stopped) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 640 } },
        });
        if (stopped) return stopCamera();
        player.srcObject = stream;
        await player.play();
        if (stopped) return;
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Camera preview unavailable");
        setMessage("Hold the QR code steady in the frame.");
        const scan = async () => {
          if (stopped) return;
          try {
            const width = canvas.width = Math.min(player.videoWidth, 640);
            const height = canvas.height = Math.round(width * player.videoHeight / player.videoWidth);
            ctx.drawImage(player, 0, 0, width, height);
            const frame = ctx.getImageData(0, 0, width, height);
            const code = decode(frame.data, width, height, { inversionAttempts: "dontInvert" });
            if (!code) {
              timer = setTimeout(scan, 200);
              return;
            }
            stopCamera();
            const reference = parseClaimReference(code.data);
            if (!reference) return setMessage(`Unrecognized QR code. ${fallback}`);
            setMessage(`Looking up ${reference}…`);
            const record = await findClaimRequest(reference);
            if (stopped) return;
            if (record) onFound(record.id);
            else setMessage(`No request found for ${reference}. ${fallback}`);
          } catch {
            stopCamera();
            if (!stopped) setMessage(`Couldn’t read the claim stub. ${fallback}`);
          }
        };
        void scan();
      } catch {
        stopCamera();
        if (!stopped) setMessage(`Camera unavailable. ${fallback}`);
      }
    }
    void start(preview);
    return () => {
      stopped = true;
      stopCamera();
    };
  }, [onFound]);

  return (
    <>
      <video ref={video} muted playsInline aria-hidden className="aspect-square w-full rounded-lg bg-black object-contain" />
      <p role="status" className="text-sm">{message}</p>
    </>
  );
}

export function ClaimScanner() {
  const [open, setOpen] = useState(false);
  const onFound = useCallback((id: string) => {
    setOpen(false);
    updateWorkspaceParams({ request: id }, true);
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full sm:w-auto">
          <ScanLine aria-hidden /> Scan claim stub
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>Scan claim stub</DialogTitle>
          <DialogDescription>
            Scanning opens the request for review. Check the student’s ID before release.
          </DialogDescription>
        </DialogHeader>
        {open && <Camera onFound={onFound} />}
      </DialogContent>
    </Dialog>
  );
}
