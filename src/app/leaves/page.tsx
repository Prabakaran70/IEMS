import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { LeavesClient, PersonalLeaveRecord } from "./leaves-client";
import { getLeaveApproverPreview } from "@/lib/leave-routing";
import { calculateUserLeaveBalances } from "@/lib/leave-settings";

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

  const currentYear = new Date().getFullYear();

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

  // Calculate dynamic balances using configured settings from the database
  const { dynamicBalances, legacyBalances } = await calculateUserLeaveBalances(
    user.id,
    currentYear
  );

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
        balances={legacyBalances}
        dynamicLeaveTypes={dynamicBalances}
        approverPreview={approverPreview}
        leaveHistory={leaveHistory as PersonalLeaveRecord[]}
        pendingApprovalsCount={pendingApprovalsCount}
      />
    </AppShell>
  );
}
