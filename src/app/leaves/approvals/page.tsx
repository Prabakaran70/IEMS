import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { LeaveApprovalsClient, PendingLeaveItem } from "./approvals-client";
import { checkProductCapacityRisk } from "@/lib/capacity-check";

export const metadata = {
  title: "Leave Approvals Queue | RupeeApex HRMS",
};

export default async function LeaveApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, id: userId } = session.user;

  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveLeaves === true ||
    session.user.appRole?.scopeLeavesAll === true;

  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;
  const isManager =
    roleLevel === RoleLevel.BRANCH_MANAGER ||
    roleLevel === RoleLevel.CLUSTER_MANAGER;

  // Also check if user is a Department Head or has leaves assigned to them
  const hasAssignedLeaves = await prisma.leaveRequest.count({
    where: { currentApproverId: userId },
  });
  const isDeptHead = await prisma.department.findFirst({
    where: { departmentHeadId: userId },
  });

  if (!isSuperAdmin && !isManager && !isHR && !isDeptHead && hasAssignedLeaves === 0) {
    redirect("/leaves");
  }

  // Super Admin and HR see all pending leaves; others see leaves assigned to them
  const whereCondition =
    isSuperAdmin || isHR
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
      />
    </AppShell>
  );
}
