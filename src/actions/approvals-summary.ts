"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, OnDutyStatus, RoleLevel } from "@prisma/client";

export interface PendingApprovalsSummary {
  pendingLeavesCount: number;
  pendingODCount: number;
  totalPendingCount: number;
  recentLeaves: Array<{
    id: string;
    userName: string;
    userDesignation: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    reason: string;
    createdAt: string;
  }>;
  recentODs: Array<{
    id: string;
    userName: string;
    userDesignation: string;
    destination: string;
    purpose: string;
    date: string;
    createdAt: string;
  }>;
}

export async function getPendingApprovalsSummary(): Promise<{
  success: boolean;
  data?: PendingApprovalsSummary;
  error?: string;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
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
    const isBranchManager = roleLevel === RoleLevel.BRANCH_MANAGER;

    // Conditions for Leaves
    let leavesWhere: any = { status: LeaveStatus.PENDING };
    if (isSuperAdmin || isHR) {
      leavesWhere = { status: LeaveStatus.PENDING };
    } else if (isBranchManager && branchId) {
      leavesWhere = {
        OR: [
          { user: { branchId }, status: LeaveStatus.PENDING },
          { currentApproverId: userId, status: LeaveStatus.PENDING },
        ],
      };
    } 
    else {
      leavesWhere = {
        currentApproverId: userId,
        status: LeaveStatus.PENDING,
      };
    }

    // Conditions for On-Duty
    let odWhere: any = { status: OnDutyStatus.PENDING };
    if (isSuperAdmin || isHR) {
      odWhere = { status: OnDutyStatus.PENDING };
    } else if (isBranchManager && branchId) {
      odWhere = {
        OR: [
          { branchId, status: OnDutyStatus.PENDING },
          { currentApproverId: userId, status: OnDutyStatus.PENDING },
        ],
      };
    } else {
      odWhere = {
        currentApproverId: userId,
        status: OnDutyStatus.PENDING,
      };
    }

    const [pendingLeavesCount, pendingODCount, recentLeavesRaw, recentODsRaw] =
      await Promise.all([
        prisma.leaveRequest.count({ where: leavesWhere }),
        prisma.onDutyRequest.count({ where: odWhere }),
        prisma.leaveRequest.findMany({
          where: leavesWhere,
          include: {
            user: {
              select: {
                name: true,
                designation: { select: { title: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
        prisma.onDutyRequest.findMany({
          where: odWhere,
          include: {
            user: {
              select: {
                name: true,
                designation: { select: { title: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 5,
        }),
      ]);

    const recentLeaves = recentLeavesRaw.map((l) => ({
      id: l.id,
      userName: l.user.name || "Employee",
      userDesignation: l.user.designation?.title || "Staff",
      leaveType: l.leaveType,
      startDate: l.startDate.toISOString(),
      endDate: l.endDate.toISOString(),
      reason: l.reason,
      createdAt: l.createdAt.toISOString(),
    }));

    const recentODs = recentODsRaw.map((od) => ({
      id: od.id,
      userName: od.user.name || "Employee",
      userDesignation: od.user.designation?.title || "Staff",
      destination: od.destination,
      purpose: od.purpose,
      date: od.dutyDate.toISOString(),
      createdAt: od.createdAt.toISOString(),
    }));

    return {
      success: true,
      data: {
        pendingLeavesCount,
        pendingODCount,
        totalPendingCount: pendingLeavesCount + pendingODCount,
        recentLeaves,
        recentODs,
      },
    };
  } catch (error) {
    console.error("Failed to fetch pending approvals summary:", error);
    return {
      success: false,
      error: "Failed to fetch approvals summary",
    };
  }
}
