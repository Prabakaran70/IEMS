import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { RolesClient } from "./roles-client";

export const metadata = {
  title: "Roles & Access Control | RupeeApex HRMS",
  description: "Define application roles and control what users can access and manage.",
};

export default async function AdminRolesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userIsHR = isHRTeam(session.user);
  const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  const canManageRoles = isSuperAdmin || (session.user.appRole ? Boolean(session.user.appRole.canManageRoles) : userIsHR);

  // Authorization check: Super Admin or user with canManageRoles
  if (!canManageRoles) {
    redirect("/dashboard");
  }

  const [roles, designations, departments, branches] = await Promise.all([
    prisma.appRole.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    }),
    prisma.designation.findMany({
      select: {
        id: true,
        title: true,
        roleLevel: true,
        departmentId: true,
        department: {
          select: { id: true, name: true, code: true },
        },
      },
      orderBy: { title: "asc" },
    }),
    prisma.department.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.branch.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <RolesClient
        roles={roles}
        designations={designations}
        departments={departments}
        branches={branches}
        isSuperAdmin={isSuperAdmin}
        canManageRoles={canManageRoles}
      />
    </>
  );
}
