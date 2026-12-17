"use client";

import Link from "next/link";
import { useSyncExternalStore, type MouseEvent } from "react";

import {
  AUTH_MODES,
  AUTH_MODE_COPY,
  authModeHref,
  type AuthMode,
} from "@/lib/auth-mode";
import { cn } from "@/lib/utils";

const subscribeLocation = (onStoreChange: () => void) => {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener("hashchange", onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener("hashchange", onStoreChange);
  };
};
const getLocationSuffix = () =>
  `${window.location.search}${window.location.hash}`;
const getServerLocationSuffix = () => "";

interface AuthModeSwitchProps {
  mode: AuthMode;
  onSelect: (mode: AuthMode, event: MouseEvent<HTMLAnchorElement>) => void;
}

export function AuthModeSwitch({ mode, onSelect }: AuthModeSwitchProps) {
  const locationSuffix = useSyncExternalStore(
    subscribeLocation,
    getLocationSuffix,
    getServerLocationSuffix,
  );

  return (
    <nav
      aria-label="Sign in or sign up"
      className="relative grid h-11 w-full grid-cols-2 rounded-xl bg-muted ring-1 ring-border ring-inset"
    >
      <span
        aria-hidden="true"
        data-mode={mode}
        data-auth-thumb
        className={cn(
          "pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border border-border bg-background transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          mode === "sign-up" ? "translate-x-full" : "translate-x-0",
        )}
      />
      {AUTH_MODES.map((item) => {
        const active = item === mode;
        return (
          <Link
            key={item}
            href={`${authModeHref(item)}${locationSuffix}`}
            aria-current={active ? "page" : undefined}
            data-auth-tab
            onClick={(event) => onSelect(item, event)}
            className={cn(
              "relative z-10 flex h-full items-center justify-center rounded-lg px-3 text-sm font-medium whitespace-nowrap text-foreground outline-none transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
              active ? "opacity-100" : "opacity-[0.65]",
            )}
          >
            {AUTH_MODE_COPY[item].label}
          </Link>
        );
      })}
    </nav>
  );
}
