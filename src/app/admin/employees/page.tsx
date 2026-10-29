import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { AppShell } from "@/components/layout/app-shell";
import { EmployeesClient } from "./employees-client";

export const metadata = {
  title: "Employee Directory | RupeeApex HRMS",
};

export default async function AdminEmployeesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const { roleLevel, clusterId, branchId } = session.user;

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
  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;

  // Authorization check: Super Admin (view-only), HR Team, Cluster Manager, Branch Manager
  const canViewEmployees = userRecord?.appRole
    ? Boolean(userRecord.appRole.canViewEmployees)
    : userIsHR || isSuperAdmin || roleLevel === RoleLevel.CLUSTER_MANAGER || roleLevel === RoleLevel.BRANCH_MANAGER;

  if (!canViewEmployees) {
    redirect("/dashboard");
  }

  const canManageEmployees =
    isSuperAdmin ||
    (userRecord?.appRole
      ? Boolean(userRecord.appRole.canCreateEmployees || userRecord.appRole.canEditEmployees)
      : userIsHR);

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

  const [employees, designations, clusters, branches, products, appRoles, departments] = await Promise.all([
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
        appRole: {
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
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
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
        departmentId: true,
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
      select: {
        id: true,
        name: true,
        code: true,
        clusterId: true,
        cluster: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { code: "asc" },
    }),

    prisma.product.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: "asc" },
    }),

    prisma.appRole.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        canViewEmployees: true,
        canCreateEmployees: true,
        canEditEmployees: true,
        canDeleteEmployees: true,
        canViewBranches: true,
        canManageDepartments: true,
        canManageRoles: true,
        canViewAttendance: true,
        canApproveLeaves: true,
        canApproveOnDuty: true,
        canViewReports: true,
        canViewAssets: true,
        canApproveL1Assets: true,
        canManageInventory: true,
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
  ]);

  return (
    <AppShell user={{ ...session.user, ...sessionUserInfo, designationTitle: sessionUserInfo.designationTitle }}>
      <EmployeesClient
        employees={employees}
        designations={designations}
        clusters={clusters}
        branches={branches}
        products={products}
        appRoles={appRoles}
        departments={departments}
        nextSuggestedEmpId={nextSuggestedEmpId}
        isSuperAdmin={isSuperAdmin}
        canManageEmployees={canManageEmployees}
      />
    </AppShell>
  );
}
