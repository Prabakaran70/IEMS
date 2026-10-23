import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { AssetInventoryClient } from "./inventory-client";

export const metadata = {
  title: "Final Stock & Delivery Area | RupeeApex HRMS",
};

export default async function AssetInventoryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, branchId } = session.user;

  // Branch scoping: Branch managers see their branch; Super Admin sees all
  const whereClause: Record<string, unknown> = {};
  if (roleLevel === "BRANCH_MANAGER" && branchId) {
    whereClause.branchId = branchId;
  }

  const [assets, branches, branchStaff] = await Promise.all([
    prisma.asset.findMany({
      where: whereClause,
      include: {
        branch: { select: { id: true, name: true, code: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true } },
        ticket: { select: { id: true, ticketNumber: true, paymentRef: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.branch.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        status: "ACTIVE",
        ...(branchId && roleLevel === "BRANCH_MANAGER" ? { branchId } : {}),
      },
      select: { id: true, name: true, employeeId: true, branchId: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <AppShell user={session.user}>
      <AssetInventoryClient
        user={session.user}
        initialAssets={assets}
        branches={branches}
        staffList={branchStaff}
      />
    </AppShell>
  );
}
