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
  dutyDate: z.string().optional(),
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
});

function parseExpectedReturnDateTime(timeStr: string, baseDate?: Date): Date {
  const targetDate = baseDate || new Date();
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

  const result = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    hours,
    minutes,
    0,
    0
  );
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

    const { purpose, destination, expectedReturnTime, dutyDate: inputDutyDate } = parsed.data;

    // Fetch user and branch
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { branch: true },
    });

    if (!user) {
      return { success: false, error: "User account not found" };
    }

    if (!user.branchId) {
      return {
        success: false,
        error: "On-Duty movement requests can only be made by branch-stationed staff.",
      };
    }

    // Determine target duty date (default to today if not provided)
    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let targetDutyDate = todayDate;
    if (inputDutyDate) {
      const [y, m, d] = inputDutyDate.split("-").map(Number);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        targetDutyDate = new Date(y, m - 1, d);
      }
    }

    const isFutureDuty = targetDutyDate.getTime() > todayDate.getTime();

    // If duty is for TODAY, require that the employee has already checked in at the branch
    if (!isFutureDuty) {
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
          error: "You must punch in at your branch before requesting an intra-day movement pass. For future days, please select Tomorrow or an advance date.",
        };
      }

      if (todayAttendance.punchOutTime) {
        return {
          success: false,
          error: "Shift already completed for today. Cannot request movement after punch out.",
        };
      }
    }

    // Check for existing pending or approved On-Duty requests for this duty date
    const existingRequest = await prisma.onDutyRequest.findFirst({
      where: {
        userId: user.id,
        dutyDate: targetDutyDate,
        status: {
          in: [OnDutyStatus.PENDING, OnDutyStatus.APPROVED],
        },
      },
    });

    if (existingRequest) {
      const dateLabel = isFutureDuty ? targetDutyDate.toLocaleDateString() : "today";
      return {
        success: false,
        error: `You already have an active movement request (${existingRequest.status}) for ${dateLabel}.`,
      };
    }

    const expectedReturnDateTime = parseExpectedReturnDateTime(expectedReturnTime, targetDutyDate);

    const onDutyRequest = await prisma.onDutyRequest.create({
      data: {
        userId: user.id,
        branchId: user.branchId,
        purpose,
        destination,
        dutyDate: targetDutyDate,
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

    const { roleLevel } = session.user;

    // Super Admin has executive audit privileges only; Branch Managers authorize field passes
    if (roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error: "Super Admin has Executive Audit privileges only. Movement approvals are governed by Branch Managers.",
      };
    }

    // Check permissions: only BRANCH_MANAGER or CLUSTER_MANAGER
    if (
      roleLevel !== RoleLevel.BRANCH_MANAGER &&
      roleLevel !== RoleLevel.CLUSTER_MANAGER
    ) {
      return {
        success: false,
        error: "Unauthorized: Only Branch Managers and supervisors can authorize movement passes.",
      };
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

    // If Branch Manager, verify branch match
    if (roleLevel === RoleLevel.BRANCH_MANAGER) {
      if (session.user.branchId && session.user.branchId !== request.branchId) {
        return {
          success: false,
          error: "Unauthorized: You can only approve movement requests for your assigned branch.",
        };
      }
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

    const { roleLevel } = session.user;

    // Super Admin has executive audit privileges only; Branch Managers authorize field passes
    if (roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error: "Super Admin has Executive Audit privileges only. Movement declinings are governed by Branch Managers.",
      };
    }

    if (
      roleLevel !== RoleLevel.BRANCH_MANAGER &&
      roleLevel !== RoleLevel.CLUSTER_MANAGER
    ) {
      return {
        success: false,
        error: "Unauthorized: Only Branch Managers and supervisors can reject movement passes.",
      };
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
