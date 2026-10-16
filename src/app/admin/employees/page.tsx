import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { EmployeesClient } from "./employees-client";

export const metadata = {
  title: "Employee Directory | Apex HRMS",
};

export default async function AdminEmployeesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const { roleLevel, clusterId, branchId } = session.user;

  // Authorization check: Super Admin, Cluster Manager, Branch Manager
  if (
    roleLevel !== RoleLevel.SUPER_ADMIN &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER &&
    roleLevel !== RoleLevel.BRANCH_MANAGER
  ) {
    redirect("/dashboard");
  }

  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;

  // Build Prisma filter for role-scoping
  // Cluster Manager sees employees in their cluster (either via branch.clusterId or managedCluster)
  // Branch Manager sees employees in their branch (via branchId)
  let employeeWhere = {};
  if (roleLevel === RoleLevel.CLUSTER_MANAGER && clusterId) {
    employeeWhere = {
      OR: [
        { branch: { clusterId: clusterId } },
        { managedCluster: { id: clusterId } },
      ],
    };
  } else if (roleLevel === RoleLevel.BRANCH_MANAGER && branchId) {
    employeeWhere = {
      branchId: branchId,
    };
  }

  // Next suggested employee ID calculation
  const totalEmployees = await prisma.user.count();
  const nextSuggestedEmpId = `EMP-${String(totalEmployees + 1).padStart(3, "0")}`;

  // Role scoping for branches
  let branchWhere = {};
  if (roleLevel === RoleLevel.CLUSTER_MANAGER && clusterId) {
    branchWhere = { clusterId };
  } else if (roleLevel === RoleLevel.BRANCH_MANAGER && branchId) {
    branchWhere = { id: branchId };
  }

  const [
    employees,
    designations,
    clusters,
    branches,
    products,
    departments,
    appRoles,
  ] = await Promise.all([
    prisma.user.findMany({
      where: employeeWhere,
      include: {
        designation: {
          select: {
            id: true,
            title: true,
            roleLevel: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
            isHeadOffice: true,
            clusterId: true,
            cluster: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        managedCluster: {
          select: {
            id: true,
            name: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        appRole: {
          select: {
            id: true,
            name: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { employeeId: "asc" },
    }),

    prisma.designation.findMany({
      select: {
        id: true,
        title: true,
        roleLevel: true,
      },
      orderBy: { title: "asc" },
    }),

    prisma.cluster.findMany({
      select: {
        id: true,
        name: true,
        branches: {
          select: {
            id: true,
            name: true,
            code: true,
          },
          orderBy: { code: "asc" },
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.branch.findMany({
      where: branchWhere,
      select: {
        id: true,
        name: true,
        code: true,
        isHeadOffice: true,
        clusterId: true,
        cluster: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ isHeadOffice: "desc" }, { code: "asc" }],
    }),

    prisma.product.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: "asc" },
    }),

    prisma.department.findMany({
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: { name: "asc" },
    }),

    prisma.appRole.findMany({
      select: {
        id: true,
        name: true,
        isSystem: true,
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    }),
  ]);

  return (
    <AppShell user={session.user}>
      <EmployeesClient
        employees={employees}
        designations={designations}
        clusters={clusters}
        branches={branches}
        products={products}
        departments={departments}
        appRoles={appRoles}
        nextSuggestedEmpId={nextSuggestedEmpId}
        isSuperAdmin={isSuperAdmin}
      />
    </AppShell>
  );
}
