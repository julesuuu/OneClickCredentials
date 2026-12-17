export type AuthMode = "sign-in" | "sign-up";

export const AUTH_MODES = [
  "sign-in",
  "sign-up",
] as const satisfies readonly AuthMode[];

export const AUTH_MODE_COPY: Record<
  AuthMode,
  { label: string; heading: string; view: "SIGN_IN" | "SIGN_UP" }
> = {
  "sign-in": { label: "Sign In", heading: "Welcome back", view: "SIGN_IN" },
  "sign-up": {
    label: "Sign Up",
    heading: "Create your account",
    view: "SIGN_UP",
  },
};

export function authModeFromPath(path: string): AuthMode | null {
  const segment = path.replace(/\/+$/, "").split("/").pop();
  return segment === "sign-in" || segment === "sign-up" ? segment : null;
}

export function authModeHref(mode: AuthMode, search = "", hash = ""): string {
  return `/auth/${mode}${search}${hash}`;
}

export function isPlainLeftClick(event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.defaultPrevented
  );
}
