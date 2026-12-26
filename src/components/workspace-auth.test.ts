import * as authUI from "@daveyplate/better-auth-ui";
import * as workspace from "@daveyplate/better-auth-ui/workspace";
import { expect, it } from "vitest";

it("shares the original auth provider with the security and account screens", () => {
  expect(workspace.AuthUIProvider).toBe(authUI.AuthUIProvider);
  expect(Object.keys(workspace).sort()).toEqual([
    "AuthUIProvider",
    "RedirectToSignIn",
    "UserButton",
  ]);
});
