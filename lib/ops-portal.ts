import type { CurrentUser } from "@/lib/auth";

type PortalUser = Pick<CurrentUser, "is_superuser" | "roles" | "is_internal_sentinel_staff" | "organization">;

export function canAccessCoreOps(user: PortalUser | null) {
  return Boolean(user?.is_superuser || user?.roles?.some(
    (role) => role === "ops_admin" || role === "sentinel_ops",
  ));
}

export function canAccessInternalFinance(user: PortalUser | null) {
  return user?.is_internal_sentinel_staff === true &&
    user.organization?.organization_type === "sentinel" &&
    user.roles?.some((role) =>
      ["finance_viewer", "finance_operator", "finance_approver", "finance_admin"].includes(role),
    );
}
