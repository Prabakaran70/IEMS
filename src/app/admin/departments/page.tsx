import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { AppShell } from "@/components/layout/app-shell";
import { DepartmentsClient } from "./departments-client";

export const metadata = {
  title: "Corporate Departments | RupeeApex HRMS",
};

export default async function AdminDepartmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      department: { select: { name: true, code: true } },
      designation: { select: { title: true } },
      appRole: true,
    },
  });

  const sessionUserInfo = {
    ...session.user,
    departmentName: userRecord?.department?.name || null,
    designationTitle: userRecord?.designation?.title || session.user.designationTitle || "Staff",
    appRoleName: userRecord?.appRole?.name || null,
    appRole: userRecord?.appRole || session.user.appRole || null,
  };

  const userIsHR = isHRTeam(sessionUserInfo);
  const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  const canManageDepartments =
    isSuperAdmin ||
    (userRecord?.appRole
      ? Boolean(userRecord.appRole.canManageDepartments)
      : userIsHR);

  // Authorization check: Super Admin (view-only), or user with canManageDepartments
  if (!isSuperAdmin && !canManageDepartments) {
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
    <AppShell user={{ ...session.user, ...sessionUserInfo, designationTitle: sessionUserInfo.designationTitle }}>
      <DepartmentsClient
        departments={departments}
        availableHeads={candidates}
        isSuperAdmin={isSuperAdmin}
        canManageDepartments={canManageDepartments}
      />
    </AppShell>
  );
}
