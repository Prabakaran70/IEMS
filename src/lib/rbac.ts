import { RoleLevel } from "@prisma/client";

export interface SessionUserInfo {
  id?: string;
  roleLevel?: RoleLevel | string;
  designationTitle?: string | null;
  appRoleName?: string | null;
  branchId?: string | null;
  clusterId?: string | null;
  departmentId?: string | null;
  departmentName?: string | null;
}

/**
 * Checks whether user is a Department Manager / Head authorized to initiate requisitions.
 */
export function canRaiseOfficeRequest(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  // Super Admin has executive read-only audit access and does not raise requisitions
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
  if (
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.roleLevel === RoleLevel.BRANCH_MANAGER
  ) {
    return true;
  }
  const designation = (user.designationTitle || "").toLowerCase();
  const appRole = (user.appRoleName || "").toLowerCase();
  return (
    designation.includes("manager") ||
    designation.includes("head") ||
    designation.includes("lead") ||
    appRole.includes("manager") ||
    appRole.includes("head")
  );
}

/**
 * Checks whether user is the Admin Manager (handles vendor sourcing, proposals & purchase receipt uploads).
 */
export function isAdminManager(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  // Super Admin is an executive observer and does not perform operational sourcing/receipts
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
  const designation = (user.designationTitle || "").toLowerCase();
  const appRole = (user.appRoleName || "").toLowerCase();
  return (
    designation.includes("admin manager") ||
    designation.includes("administration manager") ||
    designation.includes("admin executive") ||
    designation.includes("administration") ||
    appRole.includes("admin manager") ||
    appRole.includes("administration")
  );
}

/**
 * Checks whether user is Accounts Admin (handles proposal budget verification & final stock receipt approval).
 */
export function isAccountsAdmin(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  // Super Admin is an executive observer and does not perform operational budget sanction/stock audit
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
  const designation = (user.designationTitle || "").toLowerCase();
  const appRole = (user.appRoleName || "").toLowerCase();
  const dept = (user.departmentName || "").toLowerCase();
  return (
    designation.includes("account") ||
    designation.includes("finance") ||
    appRole.includes("account") ||
    appRole.includes("finance") ||
    dept.includes("finance") ||
    dept.includes("account")
  );
}

/**
 * Checks whether user has permission to manage/approve/fulfill office supply requests.
 */
export function canManageOfficeRequests(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  return (
    canRaiseOfficeRequest(user) ||
    isAdminManager(user) ||
    isAccountsAdmin(user)
  );
}

export function canAccessOfficeRequests(user?: SessionUserInfo | null): boolean {
  return Boolean(user);
}

/**
 * Checks whether user belongs to Human Resources (HR) department or holds an HR role.
 */
export function isHRTeam(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  const dept = (user.departmentName || "").toLowerCase();
  const designation = (user.designationTitle || "").toLowerCase();
  const appRole = (user.appRoleName || "").toLowerCase();
  return (
    dept.includes("human resources") ||
    dept.includes("hr") ||
    designation.includes("hr") ||
    designation.includes("human resources") ||
    appRole.includes("hr")
  );
}

/**
 * Checks whether user has permission to create, edit, or delete HR masters and employee records.
 * Per company policy: Super Admin has executive view-only visibility; HR team manages data.
 */
export function canManageHRMasters(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
  return isHRTeam(user);
}
