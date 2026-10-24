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
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    throw new Error("Unauthorized: Super Admin permissions required");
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

  // Super Admin has executive read-only privileges
  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    throw new Error(
      "Super Admin has executive read-only privileges. Creation and modifications must be performed by the Human Resources (HR) team."
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      department: { select: { name: true, code: true } },
      designation: { select: { title: true, roleLevel: true } },
      appRole: true,
    },
  });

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

  if (requiredPermission && user?.appRole) {
    if (!user.appRole[requiredPermission]) {
      throw new Error(
        `Unauthorized: Your assigned role does not grant permission to perform this action (${requiredPermission}).`
      );
    }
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

