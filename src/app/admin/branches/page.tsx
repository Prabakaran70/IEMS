import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
import { AppShell } from "@/components/layout/app-shell";
import { BranchesClient } from "./branches-client";

export const metadata = {
  title: "Branches & Geofences | RupeeApex HRMS",
};

export default async function AdminBranchesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const { roleLevel, clusterId } = session.user;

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

  // Authorization check: Super Admin (view-only), HR Team, Cluster Manager
  const canViewBranches = userRecord?.appRole
    ? Boolean(userRecord.appRole.canViewBranches)
    : userIsHR || isSuperAdmin || roleLevel === RoleLevel.CLUSTER_MANAGER;

  if (!canViewBranches) {
    redirect("/dashboard");
  }

  const canManageBranches =
    isSuperAdmin ||
    (userRecord?.appRole
      ? Boolean(userRecord.appRole.canCreateBranches || userRecord.appRole.canEditBranches)
      : userIsHR);

  // Cluster query scoping
  const clusterWhere =
    !isSuperAdmin && clusterId ? { id: clusterId } : {};

  // Branch query scoping
  const branchWhere =
    !isSuperAdmin && clusterId ? { clusterId: clusterId } : {};

  const [clusters, branches, clusterManagers, branchManagers] = await Promise.all([
    prisma.cluster.findMany({
      where: clusterWhere,
      include: {
        clusterManager: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
        _count: {
          select: { branches: true },
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.branch.findMany({
      where: branchWhere,
      include: {
        cluster: {
          select: {
            id: true,
            name: true,
          },
        },
        branchManager: {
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
      orderBy: { code: "asc" },
    }),

    // Available cluster manager candidates (for Super Admin dropdowns)
    isSuperAdmin
      ? prisma.user.findMany({
          where: {
            designation: {
              roleLevel: RoleLevel.CLUSTER_MANAGER,
            },
            status: "ACTIVE",
          },
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
            managedCluster: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),

    // Available branch manager candidates (for Super Admin dropdowns)
    isSuperAdmin
      ? prisma.user.findMany({
          where: {
            status: "ACTIVE",
          },
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
            managedBranch: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <AppShell user={{ ...session.user, ...sessionUserInfo, designationTitle: sessionUserInfo.designationTitle }}>
      <BranchesClient
        clusters={clusters}
        branches={branches}
        availableClusterManagers={clusterManagers}
        availableBranchManagers={branchManagers}
        isSuperAdmin={isSuperAdmin}
        canManageBranches={canManageBranches}
        currentUserClusterId={clusterId}
      />
    </AppShell>
  );
}
