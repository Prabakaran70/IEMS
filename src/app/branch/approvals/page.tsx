import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel, LeaveStatus, OnDutyStatus } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { BranchApprovalsHubClient } from "./branch-approvals-client";
import { PendingLeaveItem } from "@/app/leaves/approvals/approvals-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";
import { checkProductCapacityRisk } from "@/lib/capacity-check";

export const metadata = {
  title: "Branch Approvals Hub | Apex HRMS",
};

export default async function BranchApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, id: userId, branchId } = session.user;

  // Authorization: Only Managers and Super Admin
  if (
    roleLevel !== RoleLevel.BRANCH_MANAGER &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER &&
    roleLevel !== RoleLevel.SUPER_ADMIN
  ) {
    redirect("/dashboard");
  }

  // Branch Scope
  const branchWhere =
    roleLevel === RoleLevel.SUPER_ADMIN
      ? {}
      : branchId
      ? { branchId }
      : {};

  // Find target branch name
  let branchName = "Corporate Network";
  if (branchId) {
    const b = await prisma.branch.findUnique({
      where: { id: branchId },
      select: { name: true, code: true },
    });
    if (b) branchName = `${b.code} - ${b.name}`;
  }

  // Today boundaries
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  // 1. Fetch Outdoor Duty Data
  const [pendingODRequests, recentODLogs, totalStaff, outOnDutyStaff, activePunchedInStaff] =
    await Promise.all([
      prisma.onDutyRequest.findMany({
        where: {
          ...branchWhere,
          status: OnDutyStatus.PENDING,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              employeeId: true,
              designation: {
                select: { title: true },
              },
              product: {
                select: { id: true, name: true },
              },
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),

      prisma.onDutyRequest.findMany({
        where: branchWhere,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              employeeId: true,
              product: {
                select: { id: true, name: true },
              },
            },
          },
          branch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          approvedBy: {
            select: {
              id: true,
              name: true,
              employeeId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),

      prisma.user.count({
        where: {
          ...branchWhere,
          status: "ACTIVE",
        },
      }),

      prisma.onDutyRequest.count({
        where: {
          ...branchWhere,
          status: OnDutyStatus.APPROVED,
          createdAt: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
      }),

      prisma.attendance.count({
        where: {
          date: todayStart,
          punchOutTime: null,
          user: branchWhere,
        },
      }),
    ]);

  const insideOffice = Math.max(0, activePunchedInStaff - outOnDutyStaff);

  // 2. Fetch Pending Leaves Data
  const leaveWhere =
    roleLevel === RoleLevel.SUPER_ADMIN
      ? { status: LeaveStatus.PENDING }
      : {
          currentApproverId: userId,
          status: LeaveStatus.PENDING,
        };

  const rawLeaves = await prisma.leaveRequest.findMany({
    where: leaveWhere,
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
  const pendingLeaves: PendingLeaveItem[] = await Promise.all(
    rawLeaves.map(async (leave) => {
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
      <BranchApprovalsHubClient
        branchName={branchName}
        userRole={session.user.designationTitle}
        isReadOnly={roleLevel === RoleLevel.SUPER_ADMIN}
        pendingODRequests={pendingODRequests}
        recentODLogs={recentODLogs as MovementLogItem[]}
        floorStatus={{
          totalStaff,
          insideOffice,
          outOnDuty: outOnDutyStaff,
        }}
        pendingLeaves={pendingLeaves}
      />
    </AppShell>
  );
}
