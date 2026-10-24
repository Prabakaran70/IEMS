"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHRManagementSession, getScopedSession, ActionResponse } from "@/lib/action-utils";

const roleSchema = z.object({
  name: z
    .string()
    .min(2, "Role name must be at least 2 characters")
    .max(50, "Role name cannot exceed 50 characters")
    .transform((val) => val.trim()),
  description: z.string().optional().nullable(),

  // Module Permissions (CRUD Matrix)
  canViewEmployees: z.boolean().default(false),
  canCreateEmployees: z.boolean().default(false),
  canEditEmployees: z.boolean().default(false),
  canDeleteEmployees: z.boolean().default(false),

  canViewBranches: z.boolean().default(false),
  canCreateBranches: z.boolean().default(false),
  canEditBranches: z.boolean().default(false),
  canDeleteBranches: z.boolean().default(false),

  canViewAttendance: z.boolean().default(false),
  canExportAttendance: z.boolean().default(false),
  scopeAttendanceAll: z.boolean().default(false),

  canViewLeaves: z.boolean().default(false),
  canApproveLeaves: z.boolean().default(false),
  scopeLeavesAll: z.boolean().default(false),

  canViewOnDuty: z.boolean().default(false),
  canApproveOnDuty: z.boolean().default(false),
  scopeOnDutyAll: z.boolean().default(false),

  canViewReports: z.boolean().default(false),
  canExportReports: z.boolean().default(false),

  canManageRoles: z.boolean().default(false),
  canManageDepartments: z.boolean().default(false),

  // IT Asset Management (ITAM) Permissions
  canViewAssets: z.boolean().default(true),
  canRequestAssets: z.boolean().default(true),
  canApproveL1Assets: z.boolean().default(false),
  canApproveL2Assets: z.boolean().default(false),
  canManageAssetPayments: z.boolean().default(false),
  canManageInventory: z.boolean().default(false),
});

export async function getRolesAction(): Promise<ActionResponse> {
  try {
    const session = await getScopedSession();
    if (!session) throw new Error("Unauthorized");

    const roles = await prisma.appRole.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    });

    return { success: true, data: roles };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch roles";
    return { success: false, error: message };
  }
}

export async function createRoleAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageRoles");

    const parsed = roleSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, ...permissions } = parsed.data;

    const existing = await prisma.appRole.findFirst({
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
        error: `Role "${name}" already exists.`,
        fieldErrors: { name: "A role with this name already exists" },
      };
    }

    const role = await prisma.appRole.create({
      data: {
        name,
        isSystem: false,
        ...permissions,
      },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/employees");

    return { success: true, data: role };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create role";
    return { success: false, error: message };
  }
}

export async function updateRoleAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageRoles");

    const parsed = roleSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const currentRole = await prisma.appRole.findUnique({
      where: { id },
    });

    if (!currentRole) {
      return { success: false, error: "Role not found" };
    }

    const { name, ...permissions } = parsed.data;

    // Check name uniqueness if changed
    if (name.toLowerCase() !== currentRole.name.toLowerCase()) {
      const existing = await prisma.appRole.findFirst({
        where: {
          name: { equals: name, mode: "insensitive" },
          NOT: { id },
        },
      });
      if (existing) {
        return {
          success: false,
          error: `Another role with name "${name}" already exists.`,
          fieldErrors: { name: "Role name must be unique" },
        };
      }
    }

    // Protect Super Admin system role from losing critical permissions
    if (currentRole.isSystem && currentRole.name === "Super Admin") {
      permissions.canManageRoles = true;
      permissions.canViewEmployees = true;
      permissions.canEditEmployees = true;
      permissions.canDeleteEmployees = true;
      permissions.scopeAttendanceAll = true;
      permissions.scopeLeavesAll = true;
    }

    const updated = await prisma.appRole.update({
      where: { id },
      data: {
        name,
        ...permissions,
      },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/employees");

    return { success: true, data: updated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update role";
    return { success: false, error: message };
  }
}

export async function deleteRoleAction(id: string): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageRoles");

    const role = await prisma.appRole.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      return { success: false, error: "Role not found" };
    }

    if (role.isSystem) {
      return {
        success: false,
        error: `System role "${role.name}" cannot be deleted.`,
      };
    }

    if (role._count.users > 0) {
      return {
        success: false,
        error: `Cannot delete role "${role.name}" because it is currently assigned to ${role._count.users} employee(s). Please reassign personnel first.`,
      };
    }

    await prisma.appRole.delete({
      where: { id },
    });

    revalidatePath("/admin/roles");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: { message: `Role "${role.name}" deleted successfully.` },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete role";
    return { success: false, error: message };
  }
}
