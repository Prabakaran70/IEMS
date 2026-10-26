import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { UnifiedAssetsClient } from "@/components/assets/unified-assets-client";
import { AssetStatus } from "@prisma/client";
import { canViewITAssets } from "@/lib/rbac";

export const metadata = {
  title: "IT Assets Management | Apex HRMS",
};

export default async function AssetRegisterPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  if (!canViewITAssets(session.user)) {
    redirect("/assets");
  }

  const [assets, departments, branches, allocations, users, maintenances] =
    await Promise.all([
      prisma.asset.findMany({
        include: {
          department: { select: { id: true, name: true } },
          branch: { select: { id: true, name: true, code: true } },
          assignedTo: { select: { id: true, name: true, employeeId: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.department.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.branch.findMany({
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" },
      }),
      prisma.assetAllocation.findMany({
        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
              category: true,
              serialNumber: true,
              status: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              employeeId: true,
              department: { select: { name: true } },
            },
          },
          allocatedBy: { select: { name: true } },
        },
        orderBy: { allocatedAt: "desc" },
      }),
      prisma.user.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          name: true,
          employeeId: true,
          department: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.assetMaintenance.findMany({
        include: {
          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
              category: true,
              serialNumber: true,
              status: true,
            },
          },
          reportedBy: {
            select: {
              id: true,
              name: true,
              employeeId: true,
            },
          },
        },
        orderBy: { reportedDate: "desc" },
      }),
    ]);

  const availableAssets = assets
    .filter((a) => a.status === AssetStatus.AVAILABLE)
    .map((a) => ({
      id: a.id,
      assetCode: a.assetCode,
      name: a.name,
      category: a.category,
      serialNumber: a.serialNumber,
    }));

  return (
    <AppShell user={session.user}>
      <UnifiedAssetsClient
        initialAssets={assets}
        departments={departments}
        branches={branches}
        initialAllocations={allocations}
        users={users}
        availableAssets={availableAssets}
        initialMaintenances={maintenances}
        user={session.user}
      />
    </AppShell>
  );
}
