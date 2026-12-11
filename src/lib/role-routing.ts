import type { AppRole } from "@/lib/account-permissions";

export function getRoleHome(role: AppRole): string {
  switch (role) {
    case "user":
      return "/dashboard";
    case "admin":
      return "/admin";
    case "superadmin":
      return "/superadmin/accounts";
  }
}
