import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { BranchesClient } from "./branches-client";

export const metadata = {
  title: "Branches & Geofences | Apex HRMS",
};

export default async function AdminBranchesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const { roleLevel, clusterId } = session.user;

  // Authorization check: Super Admin has full write/read, Cluster Manager has read for their cluster
  if (
    roleLevel !== RoleLevel.SUPER_ADMIN &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER
  ) {
    redirect("/dashboard");
  }

  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;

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
            designation: {
              roleLevel: RoleLevel.BRANCH_MANAGER,
            },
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
    <AppShell user={session.user}>
      <BranchesClient
        clusters={clusters}
        branches={branches}
        availableClusterManagers={clusterManagers}
        availableBranchManagers={branchManagers}
        isSuperAdmin={isSuperAdmin}
        currentUserClusterId={clusterId}
      />
    </AppShell>
  );
}
