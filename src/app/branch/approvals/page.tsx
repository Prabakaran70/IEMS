import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, OnDutyStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { BranchApprovalsHubClient } from "./branch-approvals-client";
import { PendingLeaveItem } from "@/app/leaves/approvals/approvals-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";
import { checkProductCapacityRisk } from "@/lib/capacity-check";

export const metadata = {
  title: "Branch Approvals Hub | RupeeApex HRMS",
};

export default async function BranchApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, branchId, id: userId } = session.user;

  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveOnDuty === true ||
    session.user.appRole?.canApproveLeaves === true ||
    session.user.appRole?.scopeOnDutyAll === true ||
    session.user.appRole?.scopeLeavesAll === true;

  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;
  const isClusterManager = roleLevel === RoleLevel.CLUSTER_MANAGER;
  const isBranchManager = roleLevel === RoleLevel.BRANCH_MANAGER;

  const hasAssignedOD = await prisma.onDutyRequest.count({
    where: { currentApproverId: userId },
  });
  const hasAssignedLeaves = await prisma.leaveRequest.count({
    where: { currentApproverId: userId },
  });
  const isDeptHead = await prisma.department.findFirst({
    where: { departmentHeadId: userId },
  });

  if (
    !isSuperAdmin &&
    !isClusterManager &&
    !isBranchManager &&
    !isHR &&
    !isDeptHead &&
    hasAssignedOD === 0 &&
    hasAssignedLeaves === 0
  ) {
    redirect("/dashboard");
  }

  // Branch scope for floor status calculations
  const branchWhere =
    roleLevel === RoleLevel.BRANCH_MANAGER && branchId
      ? { branchId }
      : branchId
      ? { branchId }
      : {};

  // Find target branch details for header
  let branchName = "Corporate Network";
  if (branchId) {
    const b = await prisma.branch.findUnique({
      where: { id: branchId },
      select: { name: true, code: true },
    });
    if (b) branchName = `${b.code} - ${b.name}`;
  }

  // Determine query condition for pending On-Duty approvals
  let pendingODWhere: any = { status: OnDutyStatus.PENDING };
  if (isSuperAdmin || isHR) {
    pendingODWhere = { status: OnDutyStatus.PENDING };
  } else if (isBranchManager && branchId) {
    pendingODWhere = {
      OR: [
        { branchId, status: OnDutyStatus.PENDING },
        { currentApproverId: userId, status: OnDutyStatus.PENDING },
      ],
    };
  } else {
    pendingODWhere = {
      currentApproverId: userId,
      status: OnDutyStatus.PENDING,
    };
  }

  // Determine query condition for pending Leave approvals
  let pendingLeaveWhere: any = { status: LeaveStatus.PENDING };
  if (isSuperAdmin || isHR) {
    pendingLeaveWhere = { status: LeaveStatus.PENDING };
  } else if (isBranchManager && branchId) {
    pendingLeaveWhere = {
      OR: [
        { user: { branchId }, status: LeaveStatus.PENDING },
        { currentApproverId: userId, status: LeaveStatus.PENDING },
      ],
    };
  } else {
    pendingLeaveWhere = {
      currentApproverId: userId,
      status: LeaveStatus.PENDING,
    };
  }

  // Today boundaries
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const [
    rawLeaves,
    pendingODRequests,
    recentODLogs,
    totalStaff,
    outOnDutyStaff,
    activePunchedInStaff,
  ] = await Promise.all([
    // Pending leaves
    prisma.leaveRequest.findMany({
      where: pendingLeaveWhere,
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
      orderBy: { createdAt: "desc" },
    }),

    // Pending On-Duty
    prisma.onDutyRequest.findMany({
      where: pendingODWhere,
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

    // Recent OD logs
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
      take: 50,
    }),

    // Total staff in branch
    prisma.user.count({
      where: {
        ...branchWhere,
        status: "ACTIVE",
      },
    }),

    // Out on duty staff today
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

    // Active punched-in staff
    prisma.attendance.count({
      where: {
        date: todayStart,
        punchOutTime: null,
        user: branchWhere,
      },
    }),
  ]);

  // Enrich leaves with product capacity risks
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

  const insideOffice = Math.max(0, activePunchedInStaff - outOnDutyStaff);

  return (
    <AppShell user={session.user}>
      <BranchApprovalsHubClient
        branchName={branchName}
        userRole={session.user.designationTitle || "Administrator"}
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
