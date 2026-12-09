import { RoleLevel } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { isDepartmentManager, isHRTeam } from "@/lib/rbac";
import type { SessionUserInfo } from "@/lib/rbac";

function isDepartmentReportManager(user: SessionUserInfo): boolean {
  const appRoleName = (user.appRole?.name || user.appRoleName || "").toLowerCase();
  return (
    isDepartmentManager(user) &&
    !isHRTeam(user) &&
    !appRoleName.includes("hr")
  );
}

export function canViewPayrollReports(user?: SessionUserInfo | null): boolean {
  if (!user) return false;
  if (
    user.roleLevel === RoleLevel.SUPER_ADMIN ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER
  ) {
    return true;
  }

  if (isDepartmentReportManager(user)) return true;

  return user.appRole
    ? Boolean(user.appRole.canViewReports)
    : isHRTeam(user);
}

export function canExportPayrollReports(user?: SessionUserInfo | null): boolean {
  if (!canViewPayrollReports(user) || !user) return false;
  if (
    user.roleLevel === RoleLevel.SUPER_ADMIN ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    (!user.appRole && isHRTeam(user))
  ) {
    return true;
  }

  return Boolean(user.appRole?.canExportReports || user.appRole?.canExportAttendance);
}

export function getPayrollReportUserScope(
  user: SessionUserInfo & { id: string }
): Prisma.UserWhereInput {
  if (user.roleLevel === RoleLevel.SUPER_ADMIN) return {};

  if (user.roleLevel === RoleLevel.CLUSTER_MANAGER) {
    return user.clusterId
      ? { branch: { is: { clusterId: user.clusterId } } }
      : { id: user.id };
  }

  if (user.roleLevel === RoleLevel.BRANCH_MANAGER) {
    return user.branchId ? { branchId: user.branchId } : { id: user.id };
  }

  if (isDepartmentReportManager(user)) {
    return user.departmentId ? { departmentId: user.departmentId } : { id: user.id };
  }

  if (user.appRole && !user.appRole.scopeAttendanceAll) {
    if (user.branchId) return { branchId: user.branchId };
    if (user.clusterId) return { branch: { is: { clusterId: user.clusterId } } };
    if (user.departmentId) return { departmentId: user.departmentId };
    return { id: user.id };
  }

  return {};
}
