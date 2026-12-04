import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { RoleLevel } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function requireSuperAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error("Unauthorized: Authentication required");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { status: true, roleLevel: true, designation: { select: { roleLevel: true } } },
  });
  if (
    !user ||
    user.status === "INACTIVE" ||
    (user.roleLevel !== RoleLevel.SUPER_ADMIN &&
      user.designation.roleLevel !== RoleLevel.SUPER_ADMIN)
  ) {
    throw new Error("Unauthorized: Super Admin permissions required");
  }
  return session.user;
}

export async function hasLeavePoliciesPermission(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      roleLevel: true,
      designation: { select: { roleLevel: true } },
      appRole: { select: { canManageLeavePolicies: true } },
    },
  });

  return Boolean(
    user &&
    user.status !== "INACTIVE" &&
    (user.roleLevel === RoleLevel.SUPER_ADMIN ||
      user.designation.roleLevel === RoleLevel.SUPER_ADMIN ||
      user.appRole?.canManageLeavePolicies)
  );
}

export async function requireLeavePoliciesSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required");
  }

  if (!(await hasLeavePoliciesPermission(session.user.id))) {
    throw new Error("Unauthorized: Leave Policies & Quotas permission required");
  }

  return session.user;
}

export async function requirePrimarySuperAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required");
  }
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    throw new Error("Unauthorized: Super Admin permissions required");
  }

  // Server-side database verification to prevent relying solely on session JWT state
  const [user, company] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        isPrimarySuperAdmin: true,
        status: true,
        designation: { select: { roleLevel: true } },
      },
    }),
    prisma.company.findUnique({
      where: { code: "RUPEEAPEX" },
      select: { isInitialized: true, primarySuperAdminId: true },
    }),
  ]);

  if (
    !user ||
    user.status === "INACTIVE" ||
    user.designation?.roleLevel !== RoleLevel.SUPER_ADMIN ||
    !user.isPrimarySuperAdmin ||
    !company?.isInitialized ||
    company.primarySuperAdminId !== user.id
  ) {
    throw new Error("Unauthorized: Only the authorized Primary Super Admin can execute this action");
  }

  return session.user;
}

export type HRActionPermission =
  | "canCreateEmployees"
  | "canEditEmployees"
  | "canDeleteEmployees"
  | "canCreateBranches"
  | "canEditBranches"
  | "canDeleteBranches"
  | "canManageDepartments"
  | "canManageRoles";

/**
 * Enforces that employee and organizational master data (Employees, Departments, Roles, Branches)
 * can ONLY be created or modified by members of Human Resources (HR) with required granular permissions.
 * Super Admin is strictly read-only per executive governance.
 */
export async function requireHRManagementSession(requiredPermission?: HRActionPermission) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required");
  }

  // Super Admin has master authority with unrestricted create, edit, delete privileges
  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    return session.user;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      status: true,
      roleLevel: true,
      department: { select: { name: true, code: true } },
      designation: { select: { title: true, roleLevel: true } },
      appRole: true,
    },
  });
  if (!user || user.status === "INACTIVE") {
    throw new Error("Unauthorized: Active user account required");
  }

  if (
    user.roleLevel === RoleLevel.SUPER_ADMIN ||
    user.designation?.roleLevel === RoleLevel.SUPER_ADMIN
  ) {
    return session.user;
  }

  const dept = (user?.department?.name || "").toLowerCase();
  const title = (user?.designation?.title || "").toLowerCase();
  const roleName = (user?.appRole?.name || "").toLowerCase();

  const isHR =
    dept.includes("hr") ||
    dept.includes("human resources") ||
    title.includes("hr") ||
    title.includes("human resources") ||
    roleName.includes("hr");

  if (!isHR) {
    throw new Error(
      "Unauthorized: Only members of the Human Resources (HR) department can create or modify employee and organizational master data."
    );
  }

  if (requiredPermission) {
    if (!user.appRole?.[requiredPermission]) {
      throw new Error(
        `Unauthorized: Your assigned role does not grant permission to perform this action (${requiredPermission}).`
      );
    }
  }

  return session.user;
}

/**
 * Authorizes Super Admin or active HR users who have at least one branch
 * management permission (canCreateBranches or canEditBranches).
 */
export async function requireBranchManagementSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    throw new Error("Unauthorized: Authentication required");
  }

  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    return session.user;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      status: true,
      roleLevel: true,
      department: { select: { name: true, code: true } },
      designation: { select: { title: true, roleLevel: true } },
      appRole: true,
    },
  });
  if (!user || user.status === "INACTIVE") {
    throw new Error("Unauthorized: Active user account required");
  }

  if (
    user.roleLevel === RoleLevel.SUPER_ADMIN ||
    user.designation?.roleLevel === RoleLevel.SUPER_ADMIN
  ) {
    return session.user;
  }

  const dept = (user?.department?.name || "").toLowerCase();
  const title = (user?.designation?.title || "").toLowerCase();
  const roleName = (user?.appRole?.name || "").toLowerCase();

  const isHR =
    dept.includes("hr") ||
    dept.includes("human resources") ||
    title.includes("hr") ||
    title.includes("human resources") ||
    roleName.includes("hr");

  if (!isHR) {
    throw new Error(
      "Unauthorized: Only authorized HR or Super Admin users can manage branches."
    );
  }

  if (!user.appRole?.canCreateBranches && !user.appRole?.canEditBranches) {
    throw new Error(
      "Unauthorized: Branch creation or editing permission required."
    );
  }

  return session.user;
}

export async function getScopedSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return null;
  }
  return session.user;
}
