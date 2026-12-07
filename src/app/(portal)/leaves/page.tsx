import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, RoleLevel } from "@prisma/client";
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



  const currentYear = new Date().getFullYear();

  const isHR =
    (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
    (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
    session.user.appRole?.canApproveLeaves === true;

  const isSuperAdminFromSession = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

  // Fetch user profile, leave history, dynamic balances, approver routing, and pending count in parallel
  const [
    user,
    leaveHistory,
    { dynamicBalances },
    approverDirectory,
    approverPreview,
    pendingApprovalsCount,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        employeeId: true,
        roleLevel: true,
        designation: { select: { roleLevel: true } },
      },
    }),
    prisma.leaveRequest.findMany({
      where: { userId: session.user.id },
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
    }),
    calculateUserLeaveBalances(session.user.id, currentYear),
    getApproverDirectory(session.user.id),
    getLeaveApproverPreview(session.user.id),
    isSuperAdminFromSession || isHR
      ? prisma.leaveRequest.count({
          where: { status: LeaveStatus.PENDING },
        })
      : prisma.leaveRequest.count({
          where: {
            currentApproverId: session.user.id,
            status: LeaveStatus.PENDING,
          },
        }),
  ]);

  if (!user) {
    redirect("/login");
  }

  const effectiveRoleLevel =
    user.designation.roleLevel === RoleLevel.SUPER_ADMIN ||
    user.roleLevel === RoleLevel.SUPER_ADMIN
      ? RoleLevel.SUPER_ADMIN
      : (user.roleLevel ?? user.designation.roleLevel);

  return (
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
  );
}
