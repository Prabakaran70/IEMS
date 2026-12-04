import { RoleLevel } from "@prisma/client";

export const EMPLOYEE_ROLE_OPTIONS = [
  { value: RoleLevel.STAFF, label: "Staff" },
  { value: RoleLevel.MANAGER, label: "Manager" },
  { value: RoleLevel.BRANCH_MANAGER, label: "Branch Manager" },
] as const;

export const ASSIGNABLE_EMPLOYEE_ROLE_LEVELS: ReadonlySet<RoleLevel> = new Set([
  RoleLevel.STAFF,
  RoleLevel.MANAGER,
  RoleLevel.BRANCH_MANAGER,
]);

export function isSuperAdminRole(roleLevel?: RoleLevel | string | null): boolean {
  return roleLevel === RoleLevel.SUPER_ADMIN;
}

export function isStaffRole(roleLevel?: RoleLevel | string | null): boolean {
  return roleLevel === RoleLevel.STAFF || roleLevel === RoleLevel.BRANCH_STAFF;
}

/**
 * Resolves the authoritative RoleLevel for an employee record, prioritizing
 * Super Admin protection, then the saved user RoleLevel, then designation fallback.
 */
export function getEffectiveRoleLevel(employee?: {
  roleLevel?: RoleLevel | string | null;
  designation?: { roleLevel?: RoleLevel | string | null } | null;
} | null): RoleLevel {
  if (!employee) return RoleLevel.STAFF;

  if (
    employee.designation?.roleLevel === RoleLevel.SUPER_ADMIN ||
    employee.roleLevel === RoleLevel.SUPER_ADMIN
  ) {
    return RoleLevel.SUPER_ADMIN;
  }

  if (employee.roleLevel && employee.roleLevel in RoleLevel) {
    return employee.roleLevel as RoleLevel;
  }

  if (
    employee.designation?.roleLevel &&
    employee.designation.roleLevel in RoleLevel
  ) {
    return employee.designation.roleLevel as RoleLevel;
  }

  return RoleLevel.STAFF;
}

/**
 * Maps a persisted database RoleLevel into the dropdown option value used in
 * Employee Onboarding and Edit / Branch Transfer.
 */
export function normalizeEmployeeRoleSelection(
  roleLevel?: RoleLevel | string | null
): string {
  switch (roleLevel) {
    case RoleLevel.SUPER_ADMIN:
      return RoleLevel.SUPER_ADMIN;
    case RoleLevel.BRANCH_MANAGER:
      return RoleLevel.BRANCH_MANAGER;
    case RoleLevel.MANAGER:
      return RoleLevel.MANAGER;
    case RoleLevel.STAFF:
    case RoleLevel.BRANCH_STAFF:
      return RoleLevel.STAFF;
    case RoleLevel.CLUSTER_MANAGER:
      return RoleLevel.MANAGER;
    default:
      return "";
  }
}

/**
 * Parses user / CSV Role inputs into an assignable non-Super-Admin RoleLevel.
 */
export function parseAssignableRoleLevelInput(
  input?: string | null
): RoleLevel | null {
  if (!input) return null;
  const normalized = input.trim().toUpperCase().replace(/[\s-]+/g, "_");
  switch (normalized) {
    case "STAFF":
    case "BRANCH_STAFF":
      return RoleLevel.STAFF;
    case "MANAGER":
      return RoleLevel.MANAGER;
    case "BRANCH_MANAGER":
      return RoleLevel.BRANCH_MANAGER;
    default:
      return null;
  }
}

/**
 * Formats any database RoleLevel into its clean user-facing label throughout IEMS.
 */
export function formatRoleLevelLabel(
  roleLevel?: RoleLevel | string | null
): string {
  switch (roleLevel) {
    case RoleLevel.SUPER_ADMIN:
      return "Super Admin";
    case RoleLevel.BRANCH_MANAGER:
      return "Branch Manager";
    case RoleLevel.MANAGER:
      return "Manager";
    case RoleLevel.CLUSTER_MANAGER:
      return "Cluster Manager";
    case RoleLevel.STAFF:
    case RoleLevel.BRANCH_STAFF:
      return "Staff";
    default:
      return "Staff";
  }
}
