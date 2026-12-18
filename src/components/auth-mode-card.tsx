"use client";

import { AuthView, type AuthViewClassNames } from "@daveyplate/better-auth-ui";
import { usePathname } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";

import { AuthModeSwitch } from "@/components/auth-mode-switch";
import {
  AUTH_MODE_COPY,
  authModeFromPath,
  authModeHref,
  isPlainLeftClick,
  type AuthMode,
} from "@/lib/auth-mode";
import { cn } from "@/lib/utils";

interface AuthModeCardProps {
  initialMode: AuthMode;
  redirectTo: string;
  classNames: AuthViewClassNames;
  descriptions: Record<AuthMode, string>;
}

export function AuthModeCard({
  initialMode,
  redirectTo,
  classNames,
  descriptions,
}: AuthModeCardProps) {
  const pathnameMode = authModeFromPath(usePathname());
  const [mode, setMode] = useState<AuthMode>(pathnameMode ?? initialMode);
  const [direction, setDirection] = useState<"forward" | "back" | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const applyMode = (next: AuthMode, nextDirection: "forward" | "back") => {
    setDirection(nextDirection);
    setMode(next);
    setAnnouncement(`Switched to ${AUTH_MODE_COPY[next].label}`);
  };

  const selectMode = (next: AuthMode, event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainLeftClick(event)) return;
    event.preventDefault();
    if (next === mode) return;

    window.history.pushState(
      null,
      "",
      authModeHref(next, window.location.search, window.location.hash),
    );
    applyMode(next, next === "sign-up" ? "forward" : "back");
  };

  useEffect(() => {
    const onPopState = () => {
      const next = authModeFromPath(window.location.pathname);
      if (!next || next === mode) return;
      applyMode(next, next === "sign-up" ? "forward" : "back");
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [mode]);

  const copy = AUTH_MODE_COPY[mode];

  return (
    <div
      className="auth-mode-card w-full"
      data-direction={direction ?? undefined}
    >
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <AuthView
        socialLayout="vertical"
        redirectTo={redirectTo}
        view={copy.view}
        cardHeader={
          <div className="grid w-full gap-6">
            <AuthModeSwitch mode={mode} onSelect={selectMode} />
            <div data-auth-heading className="grid gap-2">
              <h1 className="text-3xl leading-tight font-semibold tracking-tight">
                {copy.heading}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {descriptions[mode]}
              </p>
              <p className="text-xs text-muted-foreground">
                All fields are required.
              </p>
            </div>
          </div>
        }
        classNames={{
          ...classNames,
          footer: cn(classNames.footer, "hidden"),
        }}
      />
    </div>
  );
}
