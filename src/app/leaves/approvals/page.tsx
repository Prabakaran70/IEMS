import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { LeaveApprovalsClient, PendingLeaveItem } from "./approvals-client";
import { checkProductCapacityRisk } from "@/lib/capacity-check";

export const metadata = {
  title: "Leave Approvals Queue | Apex HRMS",
};

export default async function LeaveApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, id: userId } = session.user;

  // Authorization: Only managers and Super Admin
  if (
    roleLevel !== RoleLevel.BRANCH_MANAGER &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER &&
    roleLevel !== RoleLevel.SUPER_ADMIN
  ) {
    redirect("/leaves");
  }

  // Super Admin can see all pending leaves; managers see leaves assigned to them
  const whereCondition =
    roleLevel === RoleLevel.SUPER_ADMIN
      ? { status: LeaveStatus.PENDING }
      : { currentApproverId: userId, status: LeaveStatus.PENDING };

  const pendingLeaves = await prisma.leaveRequest.findMany({
    where: whereCondition,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          employeeId: true,
          branchId: true,
          productId: true,
          designation: {
            select: { title: true },
          },
          branch: {
            select: { name: true, code: true },
          },
          product: {
            select: { id: true, name: true },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  // Calculate Product Capacity Risk for each pending leave
  const enrichedLeaves: PendingLeaveItem[] = await Promise.all(
    pendingLeaves.map(async (leave) => {
      let capacityAlert = null;
      if (leave.user.branchId && leave.user.productId) {
        const risk = await checkProductCapacityRisk(
          leave.user.branchId,
          leave.user.productId,
          leave.startDate,
          leave.endDate,
          leave.id
        );
        if (risk.hasRisk) {
          capacityAlert = {
            hasRisk: true,
            warningMessage: risk.warningMessage,
          };
        }
      }

      return {
        id: leave.id,
        leaveType: leave.leaveType,
        startDate: leave.startDate,
        endDate: leave.endDate,
        reason: leave.reason,
        status: leave.status,
        createdAt: leave.createdAt,
        user: {
          id: leave.user.id,
          name: leave.user.name,
          employeeId: leave.user.employeeId,
          designation: leave.user.designation,
          branch: leave.user.branch,
          product: leave.user.product,
        },
        capacityAlert,
      };
    })
  );

  return (
    <AppShell user={session.user}>
      <LeaveApprovalsClient
        pendingLeaves={enrichedLeaves}
        userRole={session.user.designationTitle}
        isReadOnly={roleLevel === RoleLevel.SUPER_ADMIN}
      />
    </AppShell>
  );
}
