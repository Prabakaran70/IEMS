import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel, AssetTicketStage } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { AssetPaymentsClient } from "./payments-client";

export const metadata = {
  title: "IT Asset Finance & Payment Clearance | RupeeApex HRMS",
};

export default async function AssetPaymentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Only Super Admin / Finance can clear payments
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    redirect("/assets/tickets");
  }

  // Fetch tickets that are approved by L2 IT or currently in payment workflow
  const paymentTickets = await prisma.assetTicket.findMany({
    where: {
      stage: {
        in: [
          AssetTicketStage.READY_FOR_PAYMENT,
          AssetTicketStage.PAID,
          AssetTicketStage.DELIVERED,
        ],
      },
    },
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
      assets: {
        select: {
          id: true,
          assetCode: true,
          purchaseCost: true,
          deliveryStatus: true,
          stockStatus: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <AppShell user={session.user}>
      <AssetPaymentsClient user={session.user} initialTickets={paymentTickets} />
    </AppShell>
  );
}
