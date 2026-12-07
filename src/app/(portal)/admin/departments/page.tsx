import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { DepartmentsClient } from "./departments-client";

export const metadata = {
  title: "Corporate Departments | RupeeApex HRMS",
};

export default async function AdminDepartmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userIsHR = isHRTeam(session.user);
  const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  const canManageDepartments = isSuperAdmin || (session.user.appRole
    ? Boolean(session.user.appRole.canManageDepartments)
    : userIsHR);

  // Authorization check: Super Admin or user with canManageDepartments
  if (!canManageDepartments) {
    redirect("/dashboard");
  }

  const [departments, candidates] = await Promise.all([
    prisma.department.findMany({
      include: {
        departmentHead: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
        designations: {
          select: {
            id: true,
            title: true,
            roleLevel: true,
            _count: {
              select: { users: true },
            },
          },
          orderBy: { title: "asc" },
        },
        _count: {
          select: { users: true },
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.user.findMany({
      where: {
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        employeeId: true,
        email: true,
        managedDepartment: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <DepartmentsClient
        departments={departments}
        availableHeads={candidates}
        isSuperAdmin={isSuperAdmin}
        canManageDepartments={canManageDepartments}
      />
    </>
  );
}
