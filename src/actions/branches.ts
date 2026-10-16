"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { requireSuperAdminSession, ActionResponse } from "@/lib/action-utils";

const branchSchema = z.object({
  code: z
    .string()
    .min(2, "Branch code must be at least 2 characters")
    .max(20, "Branch code cannot exceed 20 characters")
    .transform((val) => val.trim().toUpperCase()),
  name: z
    .string()
    .min(2, "Branch name must be at least 2 characters")
    .max(100, "Branch name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  clusterId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  branchManagerId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  latitude: z.coerce
    .number()
    .min(-90, "Latitude must be between -90 and 90")
    .max(90, "Latitude must be between -90 and 90"),
  longitude: z.coerce
    .number()
    .min(-180, "Longitude must be between -180 and 180")
    .max(180, "Longitude must be between -180 and 180"),
  geofenceRadiusMeters: z.coerce
    .number()
    .int("Radius must be a whole number")
    .min(50, "Radius must be at least 50m")
    .max(500, "Radius cannot exceed 500m")
    .default(100),
});

export async function createBranchAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const parsed = branchSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const {
      code,
      name,
      clusterId,
      branchManagerId,
      latitude,
      longitude,
      geofenceRadiusMeters,
    } = parsed.data;

    // Check code uniqueness
    const existingCode = await prisma.branch.findUnique({
      where: { code },
    });
    if (existingCode) {
      return {
        success: false,
        error: `Branch code "${code}" already exists.`,
        fieldErrors: { code: "This branch code is already in use" },
      };
    }

    // Check cluster exists if selected
    if (clusterId) {
      const cluster = await prisma.cluster.findUnique({
        where: { id: clusterId },
      });
      if (!cluster) {
        return {
          success: false,
          error: "Selected cluster not found",
          fieldErrors: { clusterId: "Valid cluster selection or standalone required" },
        };
      }
    }

    // Check branch manager if selected
    if (branchManagerId) {
      const bm = await prisma.user.findUnique({
        where: { id: branchManagerId },
        include: { designation: true, managedBranch: true },
      });

      if (!bm) {
        return {
          success: false,
          error: "Selected Branch Manager not found",
          fieldErrors: { branchManagerId: "Manager not found" },
        };
      }

      if (bm.designation.roleLevel !== RoleLevel.BRANCH_MANAGER) {
        return {
          success: false,
          error: "User is not designated as a Branch Manager",
          fieldErrors: {
            branchManagerId: "User must have a Branch Manager designation",
          },
        };
      }

      if (bm.managedBranch) {
        return {
          success: false,
          error: `User is already managing branch "${bm.managedBranch.name}"`,
          fieldErrors: {
            branchManagerId: "User is already leading another branch",
          },
        };
      }
    }

    const branch = await prisma.$transaction(async (tx) => {
      const created = await tx.branch.create({
        data: {
          code,
          name,
          clusterId,
          branchManagerId: branchManagerId || null,
          latitude,
          longitude,
          geofenceRadiusMeters,
        },
      });

      // If branch manager assigned, also update their branchId
      if (branchManagerId) {
        await tx.user.update({
          where: { id: branchManagerId },
          data: { branchId: created.id },
        });
      }

      return created;
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: branch,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create branch";
    return { success: false, error: message };
  }
}

export async function updateBranchAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const parsed = branchSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const {
      code,
      name,
      clusterId,
      branchManagerId,
      latitude,
      longitude,
      geofenceRadiusMeters,
    } = parsed.data;

    // Check branch exists
    const currentBranch = await prisma.branch.findUnique({
      where: { id },
    });
    if (!currentBranch) {
      return { success: false, error: "Branch not found" };
    }

    // Check code uniqueness
    const existingCode = await prisma.branch.findFirst({
      where: {
        code,
        NOT: { id },
      },
    });
    if (existingCode) {
      return {
        success: false,
        error: `Branch code "${code}" is already in use by another branch.`,
        fieldErrors: { code: "Branch code must be unique" },
      };
    }

    // Check cluster exists if selected
    if (clusterId) {
      const cluster = await prisma.cluster.findUnique({
        where: { id: clusterId },
      });
      if (!cluster) {
        return {
          success: false,
          error: "Selected cluster not found",
          fieldErrors: { clusterId: "Valid cluster selection or standalone required" },
        };
      }
    }

    // Check branch manager if selected
    if (branchManagerId && branchManagerId !== currentBranch.branchManagerId) {
      const bm = await prisma.user.findUnique({
        where: { id: branchManagerId },
        include: { designation: true, managedBranch: true },
      });

      if (!bm) {
        return {
          success: false,
          error: "Selected Branch Manager not found",
          fieldErrors: { branchManagerId: "Manager not found" },
        };
      }

      if (bm.designation.roleLevel !== RoleLevel.BRANCH_MANAGER) {
        return {
          success: false,
          error: "User is not designated as a Branch Manager",
          fieldErrors: {
            branchManagerId: "User must have a Branch Manager designation",
          },
        };
      }

      if (bm.managedBranch && bm.managedBranch.id !== id) {
        return {
          success: false,
          error: `User is already managing branch "${bm.managedBranch.name}"`,
          fieldErrors: {
            branchManagerId: "User is already leading another branch",
          },
        };
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const branchRecord = await tx.branch.update({
        where: { id },
        data: {
          code,
          name,
          clusterId: clusterId || null,
          branchManagerId: branchManagerId || null,
          latitude,
          longitude,
          geofenceRadiusMeters,
        },
      });

      // If branch manager assigned, sync their branch membership
      if (branchManagerId) {
        await tx.user.update({
          where: { id: branchManagerId },
          data: { branchId: id },
        });
      }

      return branchRecord;
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update branch";
    return { success: false, error: message };
  }
}

export async function deleteBranchAction(id: string): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const branch = await prisma.branch.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            onDutyRequests: true,
          },
        },
      },
    });

    if (!branch) {
      return { success: false, error: "Branch not found" };
    }

    if (branch._count.users > 0) {
      return {
        success: false,
        error: `Cannot delete branch "${branch.name}" because ${branch._count.users} employee(s) are currently stationed here. Please reassign or transfer employees first.`,
      };
    }

    if (branch._count.onDutyRequests > 0) {
      return {
        success: false,
        error: `Cannot delete branch "${branch.name}" because it has ${branch._count.onDutyRequests} on-duty approval record(s) on file for compliance.`,
      };
    }

    // Clean up manager association if any
    if (branch.branchManagerId) {
      await prisma.branch.update({
        where: { id },
        data: { branchManagerId: null },
      });
    }

    await prisma.branch.delete({
      where: { id },
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: { message: `Branch "${branch.name}" (${branch.code}) has been deleted.` },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete branch";
    return { success: false, error: message };
  }
}

