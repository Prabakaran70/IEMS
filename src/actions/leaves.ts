"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { LeaveStatus, LeaveType, RoleLevel, UserStatus } from "@prisma/client";
import { resolveLeaveApprover } from "@/lib/leave-routing";

export interface LeaveActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const applyLeaveSchema = z.object({
  leaveType: z.nativeEnum(LeaveType),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  reason: z
    .string()
    .min(3, "Reason must be at least 3 characters")
    .max(500, "Reason cannot exceed 500 characters")
    .transform((val) => val.trim()),
  departmentId: z.string().optional().nullable(),
  approverId: z.string().optional().nullable(),
});

function parseDateOnly(str: string): Date {
  const parts = str.split("-");
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }
  const d = new Date(str);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export async function applyLeaveAction(
  formData: unknown
): Promise<LeaveActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const parsed = applyLeaveSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { leaveType, startDate, endDate, reason, departmentId, approverId } = parsed.data;

    const start = parseDateOnly(startDate);
    const end = parseDateOnly(endDate);

    if (end.getTime() < start.getTime()) {
      return {
        success: false,
        error: "End date must be greater than or equal to start date",
        fieldErrors: { endDate: "End date cannot precede start date" },
      };
    }

    // Resolve approver: either the user's explicitly selected approver or dynamic default
    let finalApproverId: string;
    if (approverId && approverId.trim()) {
      const selectedApprover = await prisma.user.findUnique({
        where: { id: approverId },
        select: { id: true, status: true },
      });
      if (!selectedApprover || selectedApprover.status !== "ACTIVE") {
        return { success: false, error: "Selected approver is not active or available" };
      }
      finalApproverId = selectedApprover.id;
    } else {
      finalApproverId = await resolveLeaveApprover(session.user.id);
    }

    const leave = await prisma.leaveRequest.create({
      data: {
        userId: session.user.id,
        leaveType,
        startDate: start,
        endDate: end,
        reason,
        status: LeaveStatus.PENDING,
        departmentId: departmentId || null,
        currentApproverId: finalApproverId,
      },
      include: {
        currentApprover: {
          select: {
            id: true,
            name: true,
            employeeId: true,
          },
        },
      },
    });

    revalidatePath("/leaves");
    revalidatePath("/leaves/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: leave,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to submit leave request";
    return { success: false, error: message };
  }
}

export async function approveLeaveAction(
  leaveId: string
): Promise<LeaveActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
      include: {
        user: true,
      },
    });

    if (!leave) {
      return { success: false, error: "Leave request not found" };
    }

    if (leave.status !== LeaveStatus.PENDING) {
      return {
        success: false,
        error: `Leave request has already been ${leave.status.toLowerCase()}`,
      };
    }

    // Prevent self-approval
    if (leave.userId === session.user.id) {
      return {
        success: false,
        error: "Unauthorized: You cannot approve your own leave request.",
      };
    }

    // Verification: actor must be assigned approver, Super Admin, HR Manager, or have canApproveLeaves permission
    const isApprover = leave.currentApproverId === session.user.id;
    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isHR =
      (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
      (session.user.appRole?.name || "").toLowerCase().includes("hr manager");
    const canApproveRole = session.user.appRole?.canApproveLeaves === true;

    if (!isApprover && !isSuperAdmin && !isHR && !canApproveRole) {
      return {
        success: false,
        error: "Unauthorized: You are not authorized to approve this leave request.",
      };
    }

    // Today boundaries
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const isTodayIncluded =
      today.getTime() >= new Date(leave.startDate).getTime() &&
      today.getTime() <= new Date(leave.endDate).getTime();

    const updated = await prisma.$transaction(async (tx) => {
      const approved = await tx.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status: LeaveStatus.APPROVED,
          actionTakenById: session.user.id,
        },
      });

      // If leave dates include today, update employee status to ON_LEAVE
      if (isTodayIncluded) {
        await tx.user.update({
          where: { id: leave.userId },
          data: {
            status: UserStatus.ON_LEAVE,
          },
        });
      }

      return approved;
    });

    revalidatePath("/leaves");
    revalidatePath("/leaves/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/admin/employees");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to approve leave request";
    return { success: false, error: message };
  }
}

export async function rejectLeaveAction(
  leaveId: string,
  reason: string
): Promise<LeaveActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    if (!reason || reason.trim().length === 0) {
      return {
        success: false,
        error: "A mandatory rejection reason is required.",
      };
    }

    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
    });

    if (!leave) {
      return { success: false, error: "Leave request not found" };
    }

    if (leave.status !== LeaveStatus.PENDING) {
      return {
        success: false,
        error: `Leave request has already been ${leave.status.toLowerCase()}`,
      };
    }

    // Prevent self-rejection
    if (leave.userId === session.user.id) {
      return {
        success: false,
        error: "Unauthorized: You cannot reject your own leave request.",
      };
    }

    const isApprover = leave.currentApproverId === session.user.id;
    const isSuperAdmin = session.user.roleLevel === RoleLevel.SUPER_ADMIN;
    const isHR =
      (session.user.designationTitle || "").toLowerCase().includes("hr manager") ||
      (session.user.appRole?.name || "").toLowerCase().includes("hr manager");
    const canApproveRole = session.user.appRole?.canApproveLeaves === true;

    if (!isApprover && !isSuperAdmin && !isHR && !canApproveRole) {
      return {
        success: false,
        error: "Unauthorized: You are not authorized to reject this leave request.",
      };
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        status: LeaveStatus.REJECTED,
        actionTakenById: session.user.id,
      },
    });

    revalidatePath("/leaves");
    revalidatePath("/leaves/approvals");
    revalidatePath("/branch/approvals");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject leave request";
    return { success: false, error: message };
  }
}

export async function cancelLeaveAction(
  leaveId: string
): Promise<LeaveActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const leave = await prisma.leaveRequest.findUnique({
      where: { id: leaveId },
    });

    if (!leave) {
      return { success: false, error: "Leave request not found" };
    }

    if (leave.userId !== session.user.id) {
      return {
        success: false,
        error: "Unauthorized: You can only withdraw your own leave requests.",
      };
    }

    if (leave.status !== LeaveStatus.PENDING) {
      return {
        success: false,
        error: `Cannot cancel leave: Request is already ${leave.status.toLowerCase()}.`,
      };
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        status: LeaveStatus.CANCELLED,
      },
    });

    revalidatePath("/leaves");
    revalidatePath("/leaves/approvals");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to cancel leave request";
    return { success: false, error: message };
  }
}
