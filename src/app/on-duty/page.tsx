import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnDutyStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { OnDutyClient } from "./on-duty-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";
import { getApproverDirectory } from "@/lib/approver-directory";

export const metadata = {
  title: "On-Duty Dispatch & Movement Register | RupeeApex HRMS",
};

export default async function OnDutyPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Super Admin does not apply for personal outdoor duty - redirect to approvals queue
  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    redirect("/on-duty/approvals");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      branch: true,
      designation: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  const now = new Date();
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  // Check today's attendance
  const todayAttendance = await prisma.attendance.findUnique({
    where: {
      userId_date: {
        userId: user.id,
        date: todayDate,
      },
    },
  });

  const hasPunchedInToday = !!todayAttendance?.punchInTime;
  const hasPunchedOutToday = !!todayAttendance?.punchOutTime;

  // Active On-Duty request for today (PENDING or APPROVED)
  const activeRequest = await prisma.onDutyRequest.findFirst({
    where: {
      userId: user.id,
      createdAt: {
        gte: todayStart,
        lte: todayEnd,
      },
      status: {
        in: [OnDutyStatus.PENDING, OnDutyStatus.APPROVED],
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  // User's personal movement history
  const historyLogs = await prisma.onDutyRequest.findMany({
    where: {
      userId: user.id,
    },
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
    orderBy: {
      createdAt: "desc",
    },
    take: 30,
  });

  // Dynamic approver directory
  const approverDirectory = await getApproverDirectory(user.id);

  // Pending approvals count for managers & assigned approvers
  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveOnDuty === true;

  const isSuperAdmin = user.designation.roleLevel === RoleLevel.SUPER_ADMIN;

  const pendingApprovalsCount = isSuperAdmin || isHR
    ? await prisma.onDutyRequest.count({
        where: { status: OnDutyStatus.PENDING },
      })
    : await prisma.onDutyRequest.count({
        where: {
          OR: [
            ...(user.branchId ? [{ branchId: user.branchId, status: OnDutyStatus.PENDING }] : []),
            { currentApproverId: user.id, status: OnDutyStatus.PENDING },
          ],
        },
      });

  const branchData = user.branch
    ? {
        id: user.branch.id,
        name: user.branch.name,
        code: user.branch.code,
      }
    : null;

  return (
    <AppShell user={session.user}>
      <OnDutyClient
        user={{
          id: user.id,
          name: user.name,
          employeeId: user.employeeId,
          roleLevel: user.designation.roleLevel,
          branchId: user.branchId,
        }}
        branch={branchData}
        hasPunchedInToday={hasPunchedInToday}
        hasPunchedOutToday={hasPunchedOutToday}
        activeRequest={activeRequest}
        historyLogs={historyLogs as MovementLogItem[]}
        pendingApprovalsCount={pendingApprovalsCount}
        approverDirectory={approverDirectory}
      />
    </AppShell>
  );
}