import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { AssetTicketsClient } from "./tickets-client";

export const metadata = {
  title: "IT Asset Tickets | RupeeApex HRMS",
};

export default async function AssetTicketsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id: userId, roleLevel, branchId } = session.user;

  // Fetch branches for selection
  const branches = await prisma.branch.findMany({
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });

  // Fetch tickets based on role
  const whereClause: Record<string, unknown> = {};
  if (roleLevel !== "SUPER_ADMIN") {
    if (roleLevel === "BRANCH_MANAGER" && branchId) {
      whereClause.OR = [{ branchId }, { requesterId: userId }];
    } else {
      whereClause.requesterId = userId;
    }
  }

  const tickets = await prisma.assetTicket.findMany({
    where: whereClause,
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
      l2Approver: { select: { name: true, employeeId: true } },
      financeApprover: { select: { name: true, employeeId: true } },
      assets: { select: { id: true, assetCode: true, stockStatus: true, deliveryStatus: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AppShell user={session.user}>
      <AssetTicketsClient
        user={session.user}
        initialTickets={tickets}
        branches={branches}
      />
    </AppShell>
  );
}
