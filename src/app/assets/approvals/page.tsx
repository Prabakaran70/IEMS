import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel, AssetTicketStage, AssetStockStatus } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { AssetApprovalsClient } from "./approvals-client";

export const metadata = {
  title: "IT Asset Approvals Hub | RupeeApex HRMS",
};

export default async function AssetApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, branchId } = session.user;

  // Authorization: Only Managers, IT, and Super Admin
  if (
    roleLevel !== RoleLevel.BRANCH_MANAGER &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER &&
    roleLevel !== RoleLevel.SUPER_ADMIN
  ) {
    redirect("/assets/tickets");
  }

  // Level 1 Scope: Branch Manager sees tickets for their branch in PENDING_L1
  const l1Where: Record<string, unknown> = {
    stage: AssetTicketStage.PENDING_L1,
  };
  if (roleLevel === RoleLevel.BRANCH_MANAGER && branchId) {
    l1Where.branchId = branchId;
  }

  // Level 2 Scope: Corporate IT / Super Admin sees tickets in PENDING_L2
  const l2Where: Record<string, unknown> = {
    stage: AssetTicketStage.PENDING_L2,
  };

  const [l1Tickets, l2Tickets, spareAssets] = await Promise.all([
    prisma.assetTicket.findMany({
      where: l1Where,
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: { select: { title: true } },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assetTicket.findMany({
      where: l2Where,
      include: {
        requester: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: { select: { title: true } },
          },
        },
        branch: { select: { id: true, name: true, code: true } },
        l1Approver: { select: { name: true, employeeId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    // Available unassigned assets in corporate pool that IT can fulfill immediately
    prisma.asset.findMany({
      where: {
        stockStatus: AssetStockStatus.IN_STOCK,
        assignedToId: null,
      },
      select: {
        id: true,
        assetCode: true,
        name: true,
        category: true,
        locationType: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <AppShell user={session.user}>
      <AssetApprovalsClient
        user={session.user}
        initialL1Tickets={l1Tickets}
        initialL2Tickets={l2Tickets}
        spareAssets={spareAssets}
      />
    </AppShell>
  );
}
