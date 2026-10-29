import { RoleLevel } from "@prisma/client";

export type UserRoleType =
  | "SUPER_ADMIN"
  | "HR_MANAGER"
  | "ADMIN_MANAGER"
  | "IT_MANAGER"
  | "OPERATIONS_MANAGER"
  | "CLUSTER_MANAGER"
  | "BRANCH_MANAGER"
  | "BRANCH_STAFF";

export interface SessionUserInfo {
  id?: string;
  roleLevel?: RoleLevel | string;
  designationTitle?: string | null;
  appRoleName?: string | null;
  branchId?: string | null;
  clusterId?: string | null;
  departmentId?: string | null;
  departmentName?: string | null;
  appRole?: {
    id?: string;
    name?: string;
    canViewAssets?: boolean;
    canRequestAssets?: boolean;
    canApproveL1Assets?: boolean;
    canApproveL2Assets?: boolean;
    canManageAssetPayments?: boolean;
    canManageInventory?: boolean;
    canViewEmployees?: boolean;
    canCreateEmployees?: boolean;
    canEditEmployees?: boolean;
    canDeleteEmployees?: boolean;
    canViewBranches?: boolean;
    canCreateBranches?: boolean;
    canEditBranches?: boolean;
    canDeleteBranches?: boolean;
    canViewAttendance?: boolean;
    canExportAttendance?: boolean;
    scopeAttendanceAll?: boolean;
    canViewLeaves?: boolean;
    canApproveLeaves?: boolean;
    scopeLeavesAll?: boolean;
    canViewOnDuty?: boolean;
    canApproveOnDuty?: boolean;
    scopeOnDutyAll?: boolean;
    canViewReports?: boolean;
    canExportReports?: boolean;
    canManageRoles?: boolean;
    canManageDepartments?: boolean;
  } | null;
}

/**
 * Resolves the user's functional role strictly from authentication/session data
 */
export function getUserRole(user?: SessionUserInfo | null): UserRoleType {
  if (!user) return "BRANCH_STAFF";

  const designation = (user.designationTitle || "").toLowerCase().trim();
  const appRole = (user.appRoleName || "").toLowerCase().trim();
  const roleLevel = user.roleLevel;

  // 1. Super Admin has full master privileges across all modules
  const isSuper =
    designation.includes("super admin") ||
    appRole.includes("super admin") ||
    roleLevel === RoleLevel.SUPER_ADMIN;
  if (isSuper) return "SUPER_ADMIN";

  // 2. Administration Manager
  const isAdmin =
    (designation.includes("admin") && designation.includes("manager") && !designation.includes("super")) ||
    (appRole.includes("admin") && appRole.includes("manager") && !appRole.includes("super"));
  if (isAdmin) return "ADMIN_MANAGER";

  // 3. IT Manager
  const isIT =
    designation.includes("it manager") ||
    designation.includes("information technology manager") ||
    appRole.includes("it manager") ||
    appRole.includes("information technology manager");
  if (isIT) return "IT_MANAGER";

  // 4. Operations Manager
  const isOps =
    designation.includes("operation manager") ||
    designation.includes("operations manager") ||
    appRole.includes("operation manager") ||
    appRole.includes("operations manager");
  if (isOps) return "OPERATIONS_MANAGER";

  // 5. HR Manager
  const isHR =
    designation.includes("hr manager") ||
    designation.includes("human resources manager") ||
    appRole.includes("hr manager") ||
    appRole.includes("human resources manager");
  if (isHR) return "HR_MANAGER";

  // 6. Cluster Manager
  if (roleLevel === RoleLevel.CLUSTER_MANAGER || designation.includes("cluster manager")) {
    return "CLUSTER_MANAGER";
  }

  // 7. Branch Manager
  if (roleLevel === RoleLevel.BRANCH_MANAGER || designation.includes("branch manager")) {
    return "BRANCH_MANAGER";
  }

  return "BRANCH_STAFF";
}

/**
 * Checks whether user has permission to access the IT Asset module
 */
export function canAccessAssetModule(user?: SessionUserInfo | null): boolean {
  if (!user) return false;

  // Super Admin has full executive oversight
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;

  const role = getUserRole(user);
  if (role === "ADMIN_MANAGER" || role === "OPERATIONS_MANAGER") {
    return false;
  }
  if (role === "IT_MANAGER") {
    return true;
  }

  // If user has an explicit AppRole assigned, check if ANY IT Asset permission is enabled
  if (user.appRole) {
    return Boolean(
      user.appRole.canViewAssets ||
      user.appRole.canRequestAssets ||
      user.appRole.canApproveL1Assets ||
      user.appRole.canApproveL2Assets ||
      user.appRole.canManageAssetPayments ||
      user.appRole.canManageInventory
    );
  }

  // IT Department members have default access
  const dept = (user.departmentName || "").toLowerCase();
  const designation = (user.designationTitle || "").toLowerCase();
  if (
    dept.includes("it") ||
    dept.includes("information technology") ||
    designation.includes("it systems") ||
    designation.includes("it engineer")
  ) {
    return true;
  }

  // Cluster and Branch managers have asset oversight by default
  if (
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.roleLevel === RoleLevel.BRANCH_MANAGER
  ) {
    return true;
  }

  return false;
}

/**
 * Module 1: Dashboard & Asset Register View Access (/assets, /assets/register)
 */
export function canViewITAssets(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(
      user.appRole.canViewAssets ||
      user.appRole.canRequestAssets ||
      user.appRole.canApproveL1Assets
    );
  }
  return canAccessAssetModule(user);
}

/**
 * Module 2: Register & Manage Hardware (+ New Asset, Edit, Maintenance & Repairs)
 */
export function canManageITAssets(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(user.appRole.canRequestAssets);
  }
  const dept = (user.departmentName || "").toLowerCase();
  const designation = (user.designationTitle || "").toLowerCase();
  return dept.includes("it") || designation.includes("it");
}

/**
 * Module 3: Asset Allocation & Returns (Assign hardware, handover, accept returns)
 */
export function canAllocateITAssets(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(user.appRole.canApproveL1Assets);
  }
  return (
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER
  );
}

/**
 * Module 4: Consumables & Stock Inventory Access (/assets/inventory)
 */
export function canAccessStockInventory(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(
      user.appRole.canManageInventory ||
      user.appRole.canApproveL2Assets
    );
  }
  return (
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER
  );
}

/**
 * Module 5: Stock Inwarding & Management (+ Add Stock Item, Receive Stock)
 */
export function canManageStockInwarding(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(user.appRole.canManageInventory);
  }
  return (
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER
  );
}

/**
 * Module 6: Reports & Audit Access (/assets/reports)
 */
export function canAccessAssetReports(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  if (user.appRole) {
    return Boolean(
      user.appRole.canManageAssetPayments ||
      user.appRole.canViewReports
    );
  }
  return (
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER
  );
}

/**
 * Checks whether user has permission to access the On-Duty module
 */
export function canAccessOnDutyModule(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  return true;
}

/**
 * Checks whether user is a Department Manager (e.g. Admin Manager, IT Manager, HR Manager, Ops Manager).
 */
export function isDepartmentManager(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return false;
  if (
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.roleLevel === RoleLevel.BRANCH_MANAGER
  ) {
    return false;
  }

  const role = getUserRole(user);
  if (
    role === "ADMIN_MANAGER" ||
    role === "IT_MANAGER" ||
    role === "OPERATIONS_MANAGER" ||
    role === "HR_MANAGER"
  ) {
    return true;
  }

  const designation = (user.designationTitle || "").toLowerCase();
  const appRole = (user.appRoleName || "").toLowerCase();
  const isManagerOrHead =
    designation.includes("manager") ||
    designation.includes("head") ||
    designation.includes("lead") ||
    appRole.includes("manager") ||
    appRole.includes("head");

  return Boolean(isManagerOrHead);
}

/**
 * Backend authorization checks for administration routes
 */
export function canAccessAdministration(user?: SessionUserInfo | null): boolean {
  const role = getUserRole(user);
  return role === "SUPER_ADMIN" || role === "HR_MANAGER";
}

/**
 * Checks whether a route is allowed for the user
 */
export function isRouteAllowed(user?: SessionUserInfo | null, pathname?: string | null): boolean {
  if (!pathname) return true;
  const role = getUserRole(user);

  // Super Admin has unrestricted access to all modules and routes
  if (user?.roleLevel === RoleLevel.SUPER_ADMIN || role === "SUPER_ADMIN") {
    return true;
  }

  const cleanPath = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  if (cleanPath === "/dashboard" || cleanPath === "" || cleanPath === "/") {
    return true;
  }

  if (cleanPath.startsWith("/office-requests")) {
    return true;
  }

  if (role === "ADMIN_MANAGER") {
    if (cleanPath.startsWith("/assets")) return false;
    if (cleanPath.startsWith("/admin")) return false;
    if (cleanPath.startsWith("/branch/approvals")) return false;

    if (cleanPath.startsWith("/on-duty")) return true;
    if (cleanPath.startsWith("/attendance")) return true;
    if (cleanPath.startsWith("/leaves")) return true;
    if (cleanPath === "/branch/team" || cleanPath.startsWith("/branch/team/")) return true;

    return false;
  }

  if (role === "IT_MANAGER") {
    if (cleanPath.startsWith("/admin")) return false;
    if (cleanPath.startsWith("/branch/approvals")) return false;

    if (cleanPath.startsWith("/on-duty")) return true;
    if (cleanPath.startsWith("/attendance")) return true;
    if (cleanPath.startsWith("/leaves")) return true;
    if (cleanPath === "/branch/team" || cleanPath.startsWith("/branch/team/")) return true;
    if (cleanPath.startsWith("/assets")) return true;

    return false;
  }

  if (role === "OPERATIONS_MANAGER") {
    if (cleanPath.startsWith("/assets")) return false;
    if (cleanPath.startsWith("/admin")) return false;
    if (cleanPath.startsWith("/branch/approvals")) return false;

    if (cleanPath.startsWith("/on-duty")) return true;
    if (cleanPath.startsWith("/attendance")) return true;
    if (cleanPath.startsWith("/leaves")) return true;
    if (cleanPath === "/branch/team" || cleanPath.startsWith("/branch/team/")) return true;

    return false;
  }

  if (role === "HR_MANAGER") {
    return true;
  }

  if (
    cleanPath.startsWith("/admin/masters") ||
    cleanPath.startsWith("/admin/settings") ||
    cleanPath.startsWith("/admin/roles") ||
    cleanPath.startsWith("/admin/departments")
  ) {
    return false;
  }

  if (cleanPath.startsWith("/admin/branches") || cleanPath.startsWith("/admin/reports")) {
    return role === "CLUSTER_MANAGER";
  }

  if (cleanPath.startsWith("/admin/employees")) {
    return role === "CLUSTER_MANAGER" || role === "BRANCH_MANAGER";
  }

  if (cleanPath.startsWith("/branch/approvals")) {
    return role === "CLUSTER_MANAGER" || role === "BRANCH_MANAGER";
  }

  if (cleanPath.startsWith("/branch/team")) {
    return role === "CLUSTER_MANAGER" || role === "BRANCH_MANAGER";
  }

  return true;
}

/**
 * Checks whether user is a Department Manager / Head authorized to initiate requisitions.
 */
export function canRaiseOfficeRequest(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  // Super Admin has full write access to initiate requisitions
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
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
  // Super Admin has full operational authority to perform sourcing/proposals
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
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
  // Super Admin has full authority to sanction budgets and verify stock
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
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
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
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
 * Super Admin has full master administrative access across the entire application (read/write).
 */
export function canManageHRMasters(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return true;
  return isHRTeam(user);
}
