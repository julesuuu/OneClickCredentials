import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";

export const ac = createAccessControl(defaultStatements);

// Provider capabilities are only the first gate. Target-aware checks live in
// auth-admin-policy and must also pass for every administrative request.
export const roles = {
  user: ac.newRole({ user: [], session: [] }),
  admin: ac.newRole({
    user: ["create", "get", "ban", "impersonate"],
    session: ["list", "revoke"],
  }),
  superadmin: ac.newRole({
    user: ["create", "get", "list", "ban", "impersonate", "impersonate-admins", "set-role", "delete"],
    session: ["list", "revoke"],
  }),
};
