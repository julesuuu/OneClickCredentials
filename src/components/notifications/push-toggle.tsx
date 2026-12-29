"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushStatus, sendTestPush } from "@/app/(student)/dashboard/push";
import { useInstallApp } from "@/components/pwa-provider";
import { Button } from "@/components/ui/button";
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
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState("");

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
    if (!device || busy || testing) return;
    setBusy(true);
    setError("");
    setResult("");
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

  async function test() {
    if (!device?.enabled || busy || testing) return;
    setTesting(true);
    setError("");
    setResult("");
    try {
      const subscription = await device.manager.getSubscription();
      const response = subscription
        ? await sendTestPush(subscription.endpoint)
        : { outcome: "missing" as const };
      switch (response.outcome) {
        case "accepted":
          setResult(`Push service accepted the test (${response.status}). If no alert appears, check your device’s notification settings and Do Not Disturb.`);
          break;
        case "limited":
          setResult("Wait 15 seconds between tests.");
          break;
        case "expired":
        case "invalid":
        case "missing":
          if (subscription && response.outcome === "expired") {
            await subscription.unsubscribe().catch(() => false);
          }
          setDevice({ ...device, enabled: false });
          setResult("This device needs to reconnect. Turn push on again.");
          break;
        case "rejected":
          setResult(`Push service rejected the test (${response.status}). Share this code with support.`);
          break;
        case "unconfigured":
          setResult("Push notifications are unavailable. Contact support.");
          break;
        case "failed":
          setResult("No response from the push service. Try again later.");
          break;
      }
    } catch {
      setError("Couldn’t run the test. Reopen notifications and try again.");
    } finally {
      setTesting(false);
    }
  }

  const blocked = device && Notification.permission === "denied";
  const hint = error || result || (install?.ios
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
        {device?.enabled && !install?.ios && !blocked && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="min-h-10 px-0 sm:min-h-8"
            disabled={busy || testing}
            onClick={test}
          >
            {testing ? "Sending test…" : "Send test notification"}
          </Button>
        )}
      </div>
      {device && !install?.ios && (
        <Switch
          aria-label="Push on this device"
          checked={device.enabled}
          disabled={busy || testing || Boolean(blocked)}
          onCheckedChange={toggle}
        />
      )}
    </div>
  );
}
