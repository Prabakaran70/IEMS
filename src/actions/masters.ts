"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { requireHRManagementSession, ActionResponse } from "@/lib/action-utils";

const createDesignationSchema = z.object({
  title: z
    .string()
    .min(2, "Title must be at least 2 characters")
    .max(100, "Title cannot exceed 100 characters")
    .transform((val) => val.trim()),
  roleLevel: z.nativeEnum(RoleLevel).optional().default(RoleLevel.BRANCH_STAFF),
});

const createProductSchema = z.object({
  name: z
    .string()
    .min(2, "Product name must be at least 2 characters")
    .max(100, "Product name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  description: z
    .string()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .nullable()
    .transform((val) => (val?.trim() ? val.trim() : null)),
});

export async function createDesignationAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const parsed = createDesignationSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return {
        success: false,
        error: "Validation failed",
        fieldErrors,
      };
    }

    const { title, roleLevel } = parsed.data;

    if (roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error:
          "Super Admin authority is reserved for initial setup and Super Admin Management.",
        fieldErrors: { roleLevel: "Super Admin authority is reserved" },
      };
    }

    // Check case-insensitive uniqueness
    const existing = await prisma.designation.findFirst({
      where: {
        title: {
          equals: title,
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `Designation "${title}" already exists.`,
        fieldErrors: { title: "A designation with this title already exists" },
      };
    }

    const designation = await prisma.designation.create({
      data: {
        title,
        roleLevel,
      },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: designation,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create designation";
    return {
      success: false,
      error: message,
    };
  }
}

export async function updateDesignationAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const parsed = createDesignationSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { title, roleLevel } = parsed.data;

    const currentDesignation = await prisma.designation.findUnique({
      where: { id },
      select: { roleLevel: true },
    });
    if (!currentDesignation) {
      return { success: false, error: "Designation not found" };
    }
    if (
      currentDesignation.roleLevel === RoleLevel.SUPER_ADMIN ||
      roleLevel === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error:
          "Super Admin authority cannot be changed through ordinary designation management.",
        fieldErrors: { roleLevel: "Super Admin authority is reserved" },
      };
    }

    const existing = await prisma.designation.findFirst({
      where: {
        title: { equals: title, mode: "insensitive" },
        NOT: { id },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `Designation "${title}" already exists.`,
        fieldErrors: { title: "A designation with this title already exists" },
      };
    }

    const designation = await prisma.designation.update({
      where: { id },
      data: { title, roleLevel },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return { success: true, data: designation };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update designation";
    return { success: false, error: message };
  }
}

export async function createProductAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const parsed = createProductSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return {
        success: false,
        error: "Validation failed",
        fieldErrors,
      };
    }

    const { name, description } = parsed.data;

    // Check case-insensitive uniqueness
    const existing = await prisma.product.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `Product "${name}" already exists.`,
        fieldErrors: { name: "A product with this name already exists" },
      };
    }

    const product = await prisma.product.create({
      data: {
        name,
        description,
      },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: product,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create product";
    return {
      success: false,
      error: message,
    };
  }
}

export async function updateProductAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const parsed = createProductSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, description } = parsed.data;

    const existing = await prisma.product.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        NOT: { id },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `Product "${name}" already exists.`,
        fieldErrors: { name: "A product with this name already exists" },
      };
    }

    const product = await prisma.product.update({
      where: { id },
      data: { name, description },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return { success: true, data: product };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update product";
    return { success: false, error: message };
  }
}

export async function deleteDesignationAction(id: string): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const designation = await prisma.designation.findUnique({
      where: { id },
      select: { roleLevel: true },
    });
    if (designation?.roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error: "The Super Admin designation is protected and cannot be deleted.",
      };
    }

    const userCount = await prisma.user.count({
      where: { designationId: id },
    });

    if (userCount > 0) {
      return {
        success: false,
        error: `Cannot delete designation because ${userCount} employee(s) are currently assigned to it. Please reassign them first.`,
      };
    }

    await prisma.designation.delete({
      where: { id },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete designation";
    return { success: false, error: message };
  }
}

export async function deleteProductAction(id: string): Promise<ActionResponse> {
  try {
    await requireHRManagementSession();

    const userCount = await prisma.user.count({
      where: { productId: id },
    });

    if (userCount > 0) {
      return {
        success: false,
        error: `Cannot delete product because ${userCount} employee(s) are currently assigned to it. Please reassign them first.`,
      };
    }

    await prisma.product.delete({
      where: { id },
    });

    revalidatePath("/admin/masters");
    revalidatePath("/admin/employees");

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete product";
    return { success: false, error: message };
  }
}
