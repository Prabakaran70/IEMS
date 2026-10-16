import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { DepartmentsClient } from "./departments-client";

export const metadata = {
  title: "Corporate Departments | Apex HRMS",
};

export default async function AdminDepartmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Super Admin check
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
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
    <AppShell user={session.user}>
      <DepartmentsClient
        departments={departments}
        availableHeads={candidates}
      />
    </AppShell>
  );
}
