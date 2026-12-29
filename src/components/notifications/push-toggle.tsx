"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushStatus } from "@/app/(student)/dashboard/push";
import { useInstallApp } from "@/components/pwa-provider";
import { Switch } from "@/components/ui/switch";

interface Device {
  manager: PushManager;
  publicKey: string;
  enabled: boolean;
}

async function loadDevice(): Promise<Device | null> {
  if (!window.isSecureContext || !("Notification" in window) ||
      !("PushManager" in window) || !navigator.serviceWorker) return null;
  const worker = await navigator.serviceWorker.getRegistration();
  if (!worker?.active || !worker.pushManager) return null;
  const manager = worker.pushManager;
  const subscription = await manager.getSubscription();
  const status = await pushStatus(subscription?.endpoint);
  if (!status) return null;
  return {
    manager,
    publicKey: status.publicKey,
    enabled: status.enabled && Notification.permission === "granted",
  };
}

export function PushToggle() {
  const install = useInstallApp();
  const [device, setDevice] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadDevice().then((value) => {
      if (active) setDevice(value);
    }).catch(() => {
      if (active) setError("Couldn’t check push settings. Reopen notifications to retry.");
    });
    return () => { active = false; };
  }, []);

  async function toggle(enabled: boolean) {
    if (!device || busy) return;
    setBusy(true);
    setError("");
    try {
      if (enabled) {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setError("Allow notifications in your browser or device settings to turn this on.");
          return;
        }
        const key = atob(device.publicKey.replace(/-/g, "+").replace(/_/g, "/"));
        const subscription = await device.manager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: Uint8Array.from(key, (c) => c.charCodeAt(0)),
        });
        await enablePush(subscription.toJSON());
      } else {
        const subscription = await device.manager.getSubscription();
        if (subscription) {
          await disablePush(subscription.endpoint);
          await subscription.unsubscribe().catch(() => false);
        }
      }
      setDevice({ ...device, enabled });
    } catch {
      setError("Couldn’t update push notifications. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const blocked = device && Notification.permission === "denied";
  const hint = error || (install?.ios
    ? "For push alerts, add this app to your Home Screen and open it there."
    : blocked
      ? "Allow notifications in your browser or device settings."
      : "Receive updates while signed in, even when the app is closed.");
  if (!device && !install?.ios && !error) return null;
  return (
    <div className="flex items-center gap-3 border-b px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Push on this device</p>
        <p role="status" className="text-xs leading-4 text-muted-foreground">{hint}</p>
      </div>
      {device && !install?.ios && (
        <Switch
          aria-label="Push on this device"
          checked={device.enabled}
          disabled={busy || Boolean(blocked)}
          onCheckedChange={toggle}
        />
      )}
    </div>
  );
}
