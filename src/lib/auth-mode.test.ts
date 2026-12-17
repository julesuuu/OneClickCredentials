import { describe, expect, it } from "vitest";

import {
  AUTH_MODES,
  AUTH_MODE_COPY,
  authModeFromPath,
  authModeHref,
  isPlainLeftClick,
} from "./auth-mode";

const plainClick = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};

describe("authModeFromPath", () => {
  it.each([
    ["sign-in", "sign-in"],
    ["sign-up", "sign-up"],
    ["/auth/sign-in", "sign-in"],
    ["/auth/sign-up/", "sign-up"],
  ] as const)("resolves %s", (path, expected) => {
    expect(authModeFromPath(path)).toBe(expected);
  });

  it.each(["forgot-password", "/auth/reset-password", "/auth/two-factor", "/"])(
    "ignores non-credential path %s",
    (path) => {
      expect(authModeFromPath(path)).toBeNull();
    },
  );
});

describe("authModeHref", () => {
  it("builds the mode URL and keeps search and hash verbatim", () => {
    expect(authModeHref("sign-up", "?next=%2Fdashboard", "#top")).toBe(
      "/auth/sign-up?next=%2Fdashboard#top",
    );
    expect(authModeHref("sign-in")).toBe("/auth/sign-in");
  });
});

describe("isPlainLeftClick", () => {
  it("accepts an unmodified left click", () => {
    expect(isPlainLeftClick(plainClick)).toBe(true);
  });

  it.each([
    ["meta", { ...plainClick, metaKey: true }],
    ["ctrl", { ...plainClick, ctrlKey: true }],
    ["shift", { ...plainClick, shiftKey: true }],
    ["alt", { ...plainClick, altKey: true }],
    ["middle button", { ...plainClick, button: 1 }],
    ["already handled", { ...plainClick, defaultPrevented: true }],
  ])("ignores %s clicks", (_label, event) => {
    expect(isPlainLeftClick(event)).toBe(false);
  });
});

describe("auth mode copy", () => {
  it("maps each mode to its AuthView view and heading", () => {
    expect(AUTH_MODES).toEqual(["sign-in", "sign-up"]);
    expect(AUTH_MODE_COPY["sign-in"]).toMatchObject({
      label: "Sign In",
      heading: "Welcome back",
      view: "SIGN_IN",
    });
    expect(AUTH_MODE_COPY["sign-up"]).toMatchObject({
      label: "Sign Up",
      heading: "Create your account",
      view: "SIGN_UP",
    });
  });
});
