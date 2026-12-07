import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { LeavesClient, PersonalLeaveRecord } from "./leaves-client";
import { getLeaveApproverPreview } from "@/lib/leave-routing";
import { getApproverDirectory } from "@/lib/approver-directory";
import { calculateUserLeaveBalances } from "@/lib/leave-settings";

export const metadata = {
  title: "Leave Management & Permissions | RupeeApex HRMS",
};

export default async function LeavesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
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

  // Current calendar year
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

  // Dynamic leave balances synchronized with Leave Policies & Quotas
  const { dynamicBalances } = await calculateUserLeaveBalances(user.id, currentYear);

  // Dynamic approver directory & preview
  const approverDirectory = await getApproverDirectory(user.id);
  const approverPreview = await getLeaveApproverPreview(user.id);

  // Pending approvals count for managers / approvers
  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveLeaves === true;

  const effectiveRoleLevel =
    user.designation.roleLevel === RoleLevel.SUPER_ADMIN ||
      user.roleLevel === RoleLevel.SUPER_ADMIN
      ? RoleLevel.SUPER_ADMIN
      : (user.roleLevel ?? user.designation.roleLevel);
  const isSuperAdmin = effectiveRoleLevel === RoleLevel.SUPER_ADMIN;

  const pendingApprovalsCount = isSuperAdmin || isHR
    ? await prisma.leaveRequest.count({
      where: { status: LeaveStatus.PENDING },
    })
    : await prisma.leaveRequest.count({
      where: {
        currentApproverId: user.id,
        status: LeaveStatus.PENDING,
      },
    });

  return (
    <AppShell user={session.user}>
      <LeavesClient
        user={{
          id: user.id,
          name: user.name,
          employeeId: user.employeeId,
          roleLevel: effectiveRoleLevel,
        }}
        dynamicBalances={dynamicBalances}
        approverPreview={approverPreview}
        approverDirectory={approverDirectory}
        leaveHistory={leaveHistory as PersonalLeaveRecord[]}
        pendingApprovalsCount={pendingApprovalsCount}
      />
    </AppShell>
  );
}
