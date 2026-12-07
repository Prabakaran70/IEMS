import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
import { LeaveApprovalsClient, PendingLeaveItem } from "./approvals-client";
import { checkProductCapacityRisksBatch } from "@/lib/capacity-check";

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

  // Also check if user is a Department Head or has leaves assigned to them (only if not already authorized)
  if (!isSuperAdmin && !isManager && !isHR) {
    const [hasAssignedLeaves, isDeptHead] = await Promise.all([
      prisma.leaveRequest.count({
        where: { currentApproverId: userId },
      }),
      prisma.department.findFirst({
        where: { departmentHeadId: userId },
        select: { id: true },
      }),
    ]);

    if (!isDeptHead && hasAssignedLeaves === 0) {
      redirect("/leaves");
    }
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

  // Calculate Product Capacity Risk in a single batch instead of N+1 queries
  const capacityRisks = await checkProductCapacityRisksBatch(
    pendingLeaves.map((leave) => ({
      id: leave.id,
      branchId: leave.user.branchId,
      productId: leave.user.productId,
      startDate: leave.startDate,
      endDate: leave.endDate,
    }))
  );

  const enrichedLeaves: PendingLeaveItem[] = pendingLeaves.map((leave) => {
    const risk = capacityRisks.get(leave.id);
    const capacityAlert =
      risk && risk.hasRisk
        ? {
            hasRisk: true,
            warningMessage: risk.warningMessage,
          }
        : null;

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
  });

  return (
    <LeaveApprovalsClient
      pendingLeaves={enrichedLeaves}
      userRole={session.user.designationTitle}
    />
  );
}
