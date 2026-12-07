import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { isHRTeam } from "@/lib/rbac";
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

  const userIsHR = isHRTeam(session.user);
  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;

  // Authorization check: Super Admin (view-only), HR Team, Cluster Manager
  const canViewBranches = session.user.appRole
    ? Boolean(session.user.appRole.canViewBranches)
    : userIsHR || isSuperAdmin || roleLevel === RoleLevel.CLUSTER_MANAGER;

  if (!canViewBranches) {
    redirect("/dashboard");
  }

  const canManageBranches = isSuperAdmin || (session.user.appRole
    ? Boolean(session.user.appRole.canCreateBranches || session.user.appRole.canEditBranches)
    : userIsHR);

  // Cluster query scoping
  const clusterWhere =
    !isSuperAdmin && clusterId ? { id: clusterId } : {};

  // Branch query scoping
  const branchWhere =
    !isSuperAdmin && clusterId ? { clusterId: clusterId } : {};

  const [clusters, branches, clusterManagers] = await Promise.all([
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
  ]);

  return (
    <>
      <BranchesClient
        clusters={clusters}
        branches={branches}
        availableClusterManagers={clusterManagers}
        isSuperAdmin={isSuperAdmin}
        canManageBranches={canManageBranches}
        currentUserClusterId={clusterId}
      />
    </>
  );
}
