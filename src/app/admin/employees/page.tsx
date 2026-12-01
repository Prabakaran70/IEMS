import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { getNextEmployeeId } from "@/lib/super-admin-provisioning";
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

  const canManageEmployees = isSuperAdmin || (userRecord?.appRole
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

  const [nextSuggestedEmpId, employees, designations, clusters, branches, products, appRoles, departments, empProfileSettings] = await Promise.all([
    getNextEmployeeId(prisma),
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
        isHeadOffice: true,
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

    prisma.systemSetting.findMany({
      where: { category: "EMPLOYEE_PROFILE" },
      select: { key: true, value: true },
    }),
  ]);

  const workLocationMap = new Map<string, "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH">();
  for (const setting of empProfileSettings) {
    if (!setting.key.startsWith("emp_profile_")) continue;
    const empUid = setting.key.slice("emp_profile_".length);
    try {
      const parsed = JSON.parse(setting.value) as { workLocation?: string };
      if (
        parsed.workLocation === "ADMIN_OFFICE" ||
        parsed.workLocation === "HEAD_OFFICE" ||
        parsed.workLocation === "BRANCH"
      ) {
        workLocationMap.set(empUid, parsed.workLocation);
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const enrichedEmployees = employees.map((emp) => {
    const savedLoc = workLocationMap.get(emp.id);
    const resolvedWorkLocation: "HEAD_OFFICE" | "ADMIN_OFFICE" | "BRANCH" =
      savedLoc === "ADMIN_OFFICE"
        ? "ADMIN_OFFICE"
        : emp.branchId
          ? savedLoc === "BRANCH"
            ? "BRANCH"
            : "BRANCH"
          : savedLoc || "HEAD_OFFICE";
    return {
      ...emp,
      workLocation: resolvedWorkLocation,
    };
  });

  return (
    <AppShell user={{ ...session.user, ...sessionUserInfo, designationTitle: sessionUserInfo.designationTitle }}>
      <EmployeesClient
        employees={enrichedEmployees}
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
