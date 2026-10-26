"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnDutyStatus, RoleLevel } from "@prisma/client";

export interface OnDutyActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const requestOnDutySchema = z.object({
  purpose: z
    .string()
    .min(2, "Purpose is required")
    .max(100, "Purpose cannot exceed 100 characters")
    .transform((val) => val.trim()),
  destination: z
    .string()
    .min(2, "Destination is required")
    .max(200, "Destination cannot exceed 200 characters")
    .transform((val) => val.trim()),
  expectedReturnTime: z.string().min(1, "Expected return time is required"),
  willPunchOutFromField: z.boolean().default(true),
  departmentId: z.string().optional().nullable(),
  approverId: z.string().optional().nullable(),
});

function parseExpectedReturnDateTime(timeStr: string): Date {
  const now = new Date();
  const trimmed = timeStr.trim().toUpperCase();

  // Handle format like "04:30 PM" or "16:30"
  let hours = 17;
  let minutes = 0;

  if (trimmed.includes("AM") || trimmed.includes("PM")) {
    const isPM = trimmed.includes("PM");
    const clean = trimmed.replace("AM", "").replace("PM", "").trim();
    const parts = clean.split(":");
    let h = parseInt(parts[0], 10) || 12;
    const m = parseInt(parts[1], 10) || 0;
    if (isPM && h < 12) h += 12;
    if (!isPM && h === 12) h = 0;
    hours = h;
    minutes = m;
  } else if (trimmed.includes(":")) {
    const parts = trimmed.split(":");
    hours = parseInt(parts[0], 10) || 0;
    minutes = parseInt(parts[1], 10) || 0;
  }

  const result = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  return result;
}

export async function requestOnDutyAction(
  formData: unknown
): Promise<OnDutyActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const parsed = requestOnDutySchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { purpose, destination, expectedReturnTime, departmentId, approverId } = parsed.data;

    // Fetch user with branch and department
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        branch: {
          include: {
            branchManager: true,
            cluster: {
              include: { clusterManager: true },
            },
          },
        },
        department: {
          include: {
            departmentHead: true,
          },
        },
      },
    });

    if (!user) {
      return { success: false, error: "User account not found" };
    }

    // Verify employee has already punched in for today
    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const todayAttendance = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: user.id,
          date: todayDate,
        },
      },
    });

    if (!todayAttendance || !todayAttendance.punchInTime) {
      return {
        success: false,
        error: "You must punch in at the office before requesting an Outdoor Duty pass.",
      };
    }

    if (todayAttendance.punchOutTime) {
      return {
        success: false,
        error: "Shift already completed for today. Cannot request movement after punch out.",
      };
    }

    // Check for existing pending or approved On-Duty requests today
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const existingRequest = await prisma.onDutyRequest.findFirst({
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
    });

    if (existingRequest) {
      return {
        success: false,
        error: `You already have an active movement pass (${existingRequest.status}) for ${existingRequest.destination}.`,
      };
    }

    // Resolve target approver
    let finalApproverId: string | null = null;
    if (approverId && approverId.trim()) {
      const selectedApprover = await prisma.user.findUnique({
        where: { id: approverId },
        select: { id: true, status: true },
      });
      if (selectedApprover && selectedApprover.status === "ACTIVE") {
        finalApproverId = selectedApprover.id;
      }
    }

    if (!finalApproverId) {
      // Default routing: Branch Manager if at branch, or Department Head if at Head Office
      if (user.branchId && user.branch) {
        finalApproverId =
          user.branch.branchManagerId ||
          user.branch.cluster?.clusterManagerId ||
          null;
      } else if (user.department?.departmentHeadId) {
        finalApproverId = user.department.departmentHeadId;
      }

      if (!finalApproverId) {
        // Fallback to Super Admin or HR Manager
        const admin = await prisma.user.findFirst({
          where: {
            OR: [
              { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
              { designation: { title: { contains: "HR Manager", mode: "insensitive" } } },
            ],
          },
          select: { id: true },
        });
        finalApproverId = admin?.id || null;
      }
    }

    const expectedReturnDateTime = parseExpectedReturnDateTime(expectedReturnTime);

    const onDutyRequest = await prisma.onDutyRequest.create({
      data: {
        userId: user.id,
        branchId: user.branchId || null,
        departmentId: departmentId || user.departmentId || null,
        currentApproverId: finalApproverId,
        purpose,
        destination,
        expectedReturnTime: expectedReturnDateTime,
        status: OnDutyStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: true,
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        currentApprover: {
          select: {
            id: true,
            name: true,
            employeeId: true,
          },
        },
      },
    });

    revalidatePath("/on-duty");
    revalidatePath("/on-duty/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/attendance");

    return {
      success: true,
      data: onDutyRequest,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to submit movement request";
    return { success: false, error: message };
  }
}

export async function approveOnDutyAction(
  requestId: string
): Promise<OnDutyActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const request = await prisma.onDutyRequest.findUnique({
      where: { id: requestId },
      include: {
        branch: true,
        user: true,
      },
    });

    if (!request) {
      return { success: false, error: "Movement request not found" };
    }

    if (request.status !== OnDutyStatus.PENDING) {
      return {
        success: false,
        error: `Request is already in '${request.status}' status.`,
      };
    }

    const { roleLevel } = session.user;
    const isAssignedApprover = request.currentApproverId === session.user.id;
    const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = roleLevel === RoleLevel.CLUSTER_MANAGER;
    const isBranchManager =
      roleLevel === RoleLevel.BRANCH_MANAGER &&
      (!session.user.branchId || session.user.branchId === request.branchId);
    const isHR =
      (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
      (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
      session.user.appRole?.canApproveOnDuty === true;

    if (!isAssignedApprover && !isSuperAdmin && !isClusterManager && !isBranchManager && !isHR) {
      return {
        success: false,
        error: "Unauthorized: You are not authorized to approve this outdoor duty pass.",
      };
    }

    const updated = await prisma.onDutyRequest.update({
      where: { id: requestId },
      data: {
        status: OnDutyStatus.APPROVED,
        approvedById: session.user.id,
      },
      include: {
        user: {
          select: {
            name: true,
            employeeId: true,
          },
        },
        approvedBy: {
          select: {
            name: true,
            employeeId: true,
          },
        },
      },
    });

    revalidatePath("/on-duty");
    revalidatePath("/on-duty/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/attendance");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to approve movement pass";
    return { success: false, error: message };
  }
}

export async function rejectOnDutyAction(
  requestId: string,
  reason?: string
): Promise<OnDutyActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const request = await prisma.onDutyRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: "Movement request not found" };
    }

    if (request.status !== OnDutyStatus.PENDING) {
      return {
        success: false,
        error: `Request is already in '${request.status}' status.`,
      };
    }

    const { roleLevel } = session.user;
    const isAssignedApprover = request.currentApproverId === session.user.id;
    const isSuperAdmin = roleLevel === RoleLevel.SUPER_ADMIN;
    const isClusterManager = roleLevel === RoleLevel.CLUSTER_MANAGER;
    const isBranchManager =
      roleLevel === RoleLevel.BRANCH_MANAGER &&
      (!session.user.branchId || session.user.branchId === request.branchId);
    const isHR =
      (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
      (session.user.appRole?.name || "").toLowerCase().includes("hr manager") ||
      session.user.appRole?.canApproveOnDuty === true;

    if (!isAssignedApprover && !isSuperAdmin && !isClusterManager && !isBranchManager && !isHR) {
      return {
        success: false,
        error: "Unauthorized: You are not authorized to reject this movement pass.",
      };
    }

    const updated = await prisma.onDutyRequest.update({
      where: { id: requestId },
      data: {
        status: OnDutyStatus.REJECTED,
        approvedById: session.user.id,
      },
    });

    revalidatePath("/on-duty");
    revalidatePath("/on-duty/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/attendance");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject movement pass";
    return { success: false, error: message };
  }
}

export async function markReturnedAction(
  requestId: string
): Promise<OnDutyActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const request = await prisma.onDutyRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return { success: false, error: "Movement request not found" };
    }

    // Either the employee themselves or their Branch Manager can mark returned
    const isOwner = request.userId === session.user.id;
    const isManager =
      session.user.roleLevel === RoleLevel.BRANCH_MANAGER &&
      session.user.branchId === request.branchId;
    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;

    if (!isOwner && !isManager && !isSuperAdmin) {
      return {
        success: false,
        error: "Unauthorized: Only the employee or their Branch Manager can mark returned to branch.",
      };
    }

    const updated = await prisma.onDutyRequest.update({
      where: { id: requestId },
      data: {
        status: OnDutyStatus.COMPLETED,
      },
    });

    revalidatePath("/on-duty");
    revalidatePath("/on-duty/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/attendance");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update return status";
    return { success: false, error: message };
  }
}
