import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, LeaveType, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { LeavesClient, LeaveBalances, PersonalLeaveRecord } from "./leaves-client";
import { getLeaveApproverPreview } from "@/lib/leave-routing";

export const metadata = {
  title: "Leave Management & Permissions | Apex HRMS",
};

export default async function LeavesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Super Admin is Executive Overseer -> redirect to company-wide Leave Applications Monitor
  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    redirect("/leaves/approvals");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      designation: true,
      branch: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  // Current calendar year boundaries
  const currentYear = new Date().getFullYear();
  const yearStart = new Date(currentYear, 0, 1);
  const yearEnd = new Date(currentYear, 11, 31, 23, 59, 59, 999);

  // User's leave history
  const leaveHistory = await prisma.leaveRequest.findMany({
    where: {
      userId: user.id,
    },
    include: {
      currentApprover: {
        select: {
          id: true,
          name: true,
          employeeId: true,
        },
      },
      actionTakenBy: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  // Calculate used leaves for approved requests this year
  const approvedThisYear = leaveHistory.filter(
    (l) =>
      l.status === LeaveStatus.APPROVED &&
      new Date(l.startDate) >= yearStart &&
      new Date(l.startDate) <= yearEnd
  );

  const calculateDays = (start: Date, end: Date) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    const days = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, days);
  };

  let usedCasual = 0;
  let usedSick = 0;
  let usedEarned = 0;
  let usedShortPermission = 0;

  for (const l of approvedThisYear) {
    const count = calculateDays(l.startDate, l.endDate);
    if (l.leaveType === LeaveType.CASUAL) usedCasual += count;
    else if (l.leaveType === LeaveType.SICK) usedSick += count;
    else if (l.leaveType === LeaveType.EARNED) usedEarned += count;
    else if (l.leaveType === LeaveType.SHORT_PERMISSION) usedShortPermission += count;
  }

  const balances: LeaveBalances = {
    casual: { total: 12, used: usedCasual, remaining: Math.max(0, 12 - usedCasual) },
    sick: { total: 8, used: usedSick, remaining: Math.max(0, 8 - usedSick) },
    earned: { total: 15, used: usedEarned, remaining: Math.max(0, 15 - usedEarned) },
    shortPermission: {
      total: 2,
      used: usedShortPermission,
      remaining: Math.max(0, 2 - usedShortPermission),
    },
  };

  // Dynamic approver preview
  const approverPreview = await getLeaveApproverPreview(user.id);

  // Pending approvals count for managers
  const isManagerOrAdmin =
    user.designation.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.designation.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.designation.roleLevel === RoleLevel.SUPER_ADMIN;

  const pendingApprovalsCount = isManagerOrAdmin
    ? await prisma.leaveRequest.count({
        where: {
          currentApproverId: user.id,
          status: LeaveStatus.PENDING,
        },
      })
    : 0;

  return (
    <AppShell user={session.user}>
      <LeavesClient
        user={{
          id: user.id,
          name: user.name,
          employeeId: user.employeeId,
          roleLevel: user.designation.roleLevel,
        }}
        balances={balances}
        approverPreview={approverPreview}
        leaveHistory={leaveHistory as PersonalLeaveRecord[]}
        pendingApprovalsCount={pendingApprovalsCount}
      />
    </AppShell>
  );
}
