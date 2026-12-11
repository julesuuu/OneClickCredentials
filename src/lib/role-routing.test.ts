import { describe, expect, it } from "vitest";
import { getRoleHome } from "./role-routing";

describe("getRoleHome", () => {
  it("routes regular users to the student dashboard", () => {
    expect(getRoleHome("user")).toBe("/dashboard");
  });

  it("routes admins to the registrar workspace", () => {
    expect(getRoleHome("admin")).toBe("/admin");
  });

  it("routes superadmins to the dedicated accounts workspace", () => {
    expect(getRoleHome("superadmin")).toBe("/superadmin/accounts");
  });
});
