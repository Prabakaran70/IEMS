import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnDutyStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ApprovalsClient } from "./approvals-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";

export const metadata = {
  title: "Branch Movement Approvals | RupeeApex HRMS",
};

export default async function OnDutyApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, branchId, id: userId } = session.user;

  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveOnDuty === true ||
    session.user.appRole?.scopeOnDutyAll === true;

  const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;
  const isClusterManager = roleLevel === RoleLevel.CLUSTER_MANAGER;
  const isBranchManager = roleLevel === RoleLevel.BRANCH_MANAGER;

  const hasAssignedRequests = await prisma.onDutyRequest.count({
    where: { currentApproverId: userId },
  });
  const isDeptHead = await prisma.department.findFirst({
    where: { departmentHeadId: userId },
  });

  if (!isSuperAdmin && !isClusterManager && !isBranchManager && !isHR && !isDeptHead && hasAssignedRequests === 0) {
    redirect("/on-duty");
  }

  // Branch scope for floor status calculations
  const branchWhere =
    roleLevel === RoleLevel.BRANCH_MANAGER && branchId
      ? { branchId }
      : branchId
      ? { branchId }
      : {};

  // Determine query condition for pending approvals
  let pendingWhere: any = { status: OnDutyStatus.PENDING };
  if (isSuperAdmin || isHR) {
    pendingWhere = { status: OnDutyStatus.PENDING };
  } else if (isBranchManager && branchId) {
    pendingWhere = {
      OR: [
        { branchId, status: OnDutyStatus.PENDING },
        { currentApproverId: userId, status: OnDutyStatus.PENDING },
      ],
    };
  } else {
    pendingWhere = {
      currentApproverId: userId,
      status: OnDutyStatus.PENDING,
    };
  }

  // Find target branch details for header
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

  const [pendingRequests, recentLogs, totalStaff, outOnDutyStaff, activePunchedInStaff] =
    await Promise.all([
      prisma.onDutyRequest.findMany({
        where: pendingWhere,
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
        take: 50,
      }),

      // Floor status calculation: Total staff in branch
      prisma.user.count({
        where: {
          ...branchWhere,
          status: "ACTIVE",
        },
      }),

      // Out on Duty staff today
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

      // Punched In staff today who haven't punched out yet
      prisma.attendance.count({
        where: {
          date: todayStart,
          punchOutTime: null,
          user: branchWhere,
        },
      }),
    ]);

  const insideOffice = Math.max(0, activePunchedInStaff - outOnDutyStaff);

  return (
    <AppShell user={session.user}>
      <ApprovalsClient
        pendingRequests={pendingRequests}
        recentLogs={recentLogs as MovementLogItem[]}
        floorStatus={{
          totalStaff,
          insideOffice,
          outOnDuty: outOnDutyStaff,
        }}
        branchName={branchName}
      />
    </AppShell>
  );
}
