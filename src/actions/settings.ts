"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { LeaveType } from "@prisma/client";
import { requireLeavePoliciesSession, ActionResponse } from "@/lib/action-utils";
import {
  DEFAULT_LEAVE_TYPES,
  getOrCreateLeaveSettings,
  LeaveTypeSettingItem,
} from "@/lib/leave-settings";

const updateLeaveSettingSchema = z.object({
  id: z.string().min(1, "Setting ID is required"),
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  daysAllowed: z.coerce
    .number()
    .int("Days must be an integer")
    .min(0, "Days allowed cannot be negative")
    .max(365, "Days cannot exceed 365"),
  period: z.enum(["YEARLY", "MONTHLY"]).default("YEARLY"),
  description: z.string().max(500).optional().nullable(),
  isActive: z.boolean().default(true),
  color: z.string().optional().nullable(),
});

const createLeaveSettingSchema = z.object({
  code: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(50)
    .transform((val) => val.trim().toUpperCase().replace(/\s+/g, "_")),
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  daysAllowed: z.coerce
    .number()
    .int("Days must be an integer")
    .min(0, "Days allowed cannot be negative")
    .max(365, "Days cannot exceed 365"),
  period: z.enum(["YEARLY", "MONTHLY"]).default("YEARLY"),
  description: z.string().max(500).optional().nullable(),
  isActive: z.boolean().default(true),
  color: z.string().default("blue"),
});

export async function getLeaveSettingsAction(): Promise<
  ActionResponse<LeaveTypeSettingItem[]>
> {
  try {
    await requireLeavePoliciesSession();
    const settings = await getOrCreateLeaveSettings();
    return { success: true, data: settings };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load leave settings";
    return { success: false, error: message };
  }
}

export async function updateLeaveSettingAction(
  formData: unknown
): Promise<ActionResponse<LeaveTypeSettingItem>> {
  try {
    await requireLeavePoliciesSession();

    const parsed = updateLeaveSettingSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { id, name, daysAllowed, period, description, isActive, color } = parsed.data;

    const existing = await prisma.leaveTypeSetting.findUnique({
      where: { id },
    });

    if (!existing) {
      return { success: false, error: "Leave type setting not found" };
    }

    const updated = await prisma.leaveTypeSetting.update({
      where: { id },
      data: {
        name,
        daysAllowed,
        period,
        description: description || null,
        isActive,
        color: color || existing.color,
      },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin/leave-policies");
    revalidatePath("/leaves");
    revalidatePath("/leaves/approvals");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update leave policy";
    return { success: false, error: message };
  }
}

export async function createLeaveSettingAction(
  formData: unknown
): Promise<ActionResponse<LeaveTypeSettingItem>> {
  try {
    await requireLeavePoliciesSession();

    const parsed = createLeaveSettingSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { code, name, daysAllowed, period, description, isActive, color } = parsed.data;

    const supportedLeaveTypes = Object.values(LeaveType) as string[];
    if (!supportedLeaveTypes.includes(code)) {
      return {
        success: false,
        error: `Unsupported leave code "${code}". Supported codes: ${supportedLeaveTypes.join(", ")}.`,
        fieldErrors: {
          code: `Must be one of: ${supportedLeaveTypes.join(", ")}`,
        },
      };
    }

    // Check duplicate code
    const existing = await prisma.leaveTypeSetting.findUnique({
      where: { code },
    });

    if (existing) {
      return {
        success: false,
        error: `A leave type with code "${code}" already exists.`,
        fieldErrors: { code: "This code already exists" },
      };
    }

    const created = await prisma.leaveTypeSetting.create({
      data: {
        code,
        name,
        daysAllowed,
        period,
        description: description || null,
        isActive,
        color,
      },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin/leave-policies");
    revalidatePath("/leaves");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: created,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create leave policy";
    return { success: false, error: message };
  }
}

export async function deleteLeaveSettingAction(
  id: string
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireLeavePoliciesSession();

    const existing = await prisma.leaveTypeSetting.findUnique({
      where: { id },
    });

    if (!existing) {
      return { success: false, error: "Leave type setting not found" };
    }

    // Protect core system leave types from deletion
    const protectedCodes = ["CASUAL", "SICK", "EARNED", "SHORT_PERMISSION"];
    if (protectedCodes.includes(existing.code)) {
      return {
        success: false,
        error: `Cannot delete core system leave type "${existing.name}". You can set its allowed days to 0 or deactivate it instead.`,
      };
    }

    await prisma.leaveTypeSetting.delete({
      where: { id },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin/leave-policies");
    revalidatePath("/leaves");
    revalidatePath("/dashboard");

    return { success: true, data: { id } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete leave setting";
    return { success: false, error: message };
  }
}

export async function resetLeaveSettingsToDefaultAction(): Promise<
  ActionResponse<LeaveTypeSettingItem[]>
> {
  try {
    await requireLeavePoliciesSession();

    for (const item of DEFAULT_LEAVE_TYPES) {
      await prisma.leaveTypeSetting.upsert({
        where: { code: item.code },
        update: {
          daysAllowed: item.daysAllowed,
          period: item.period,
          isActive: true,
          name: item.name,
        },
        create: {
          code: item.code,
          name: item.name,
          daysAllowed: item.daysAllowed,
          period: item.period,
          description: item.description,
          color: item.color,
          isActive: true,
        },
      });
    }

    const all = await prisma.leaveTypeSetting.findMany({
      orderBy: { createdAt: "asc" },
    });

    revalidatePath("/admin/settings");
    revalidatePath("/admin/leave-policies");
    revalidatePath("/leaves");
    revalidatePath("/dashboard");

    return { success: true, data: all };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reset leave policies";
    return { success: false, error: message };
  }
}
