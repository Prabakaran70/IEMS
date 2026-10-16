import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnDutyStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ApprovalsClient } from "./approvals-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";

export const metadata = {
  title: "Branch Movement Approvals | Apex HRMS",
};

export default async function OnDutyApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roleLevel, branchId } = session.user;

  // Authorization: Only Branch Managers, Cluster Managers, and Super Admins
  if (
    roleLevel !== RoleLevel.BRANCH_MANAGER &&
    roleLevel !== RoleLevel.CLUSTER_MANAGER &&
    roleLevel !== RoleLevel.SUPER_ADMIN
  ) {
    redirect("/on-duty");
  }

  // Determine branch scope: Super Admin sees all requests across company
  const branchWhere =
    roleLevel === RoleLevel.SUPER_ADMIN
      ? {}
      : roleLevel === RoleLevel.BRANCH_MANAGER && branchId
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

  // Today boundaries
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const [pendingRequests, recentLogs, totalStaff, outOnDutyStaff, activePunchedInStaff] =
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
        isReadOnly={roleLevel === RoleLevel.SUPER_ADMIN}
      />
    </AppShell>
  );
}
