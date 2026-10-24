"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { requireHRManagementSession, getScopedSession, ActionResponse } from "@/lib/action-utils";

const departmentSchema = z.object({
  name: z
    .string()
    .min(2, "Department name must be at least 2 characters")
    .max(100, "Department name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  code: z
    .string()
    .min(2, "Code must be at least 2 characters")
    .max(15, "Code cannot exceed 15 characters")
    .transform((val) => val.trim().toUpperCase()),
  description: z.string().optional().nullable(),
  departmentHeadId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  designations: z.array(z.string()).optional().default([]),
});

export async function getDepartmentsAction(): Promise<ActionResponse> {
  try {
    const session = await getScopedSession();
    if (!session) throw new Error("Unauthorized");

    const departments = await prisma.department.findMany({
      include: {
        departmentHead: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
        _count: {
          select: { users: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return { success: true, data: departments };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch departments";
    return { success: false, error: message };
  }
}

export async function createDepartmentAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageDepartments");

    const parsed = departmentSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, code, description, departmentHeadId, designations } = parsed.data;

    // Check code uniqueness
    const existingCode = await prisma.department.findUnique({
      where: { code },
    });
    if (existingCode) {
      return {
        success: false,
        error: `Department code "${code}" is already in use.`,
        fieldErrors: { code: "Code must be unique" },
      };
    }

    // Check name uniqueness
    const existingName = await prisma.department.findUnique({
      where: { name },
    });
    if (existingName) {
      return {
        success: false,
        error: `Department "${name}" already exists.`,
        fieldErrors: { name: "Department name must be unique" },
      };
    }

    // If head selected, verify user exists
    if (departmentHeadId) {
      const headUser = await prisma.user.findUnique({
        where: { id: departmentHeadId },
        include: { managedDepartment: true },
      });
      if (!headUser) {
        return {
          success: false,
          error: "Selected Department Head not found",
          fieldErrors: { departmentHeadId: "User not found" },
        };
      }
      if (headUser.managedDepartment) {
        return {
          success: false,
          error: `User is already heading department "${headUser.managedDepartment.name}"`,
          fieldErrors: { departmentHeadId: "User already heads another department" },
        };
      }
    }

    const department = await prisma.department.create({
      data: {
        name,
        code,
        description: description || null,
        departmentHeadId: departmentHeadId || null,
      },
    });

    if (designations && designations.length > 0) {
      for (const rawTitle of designations) {
        const trimmed = rawTitle.trim();
        if (!trimmed) continue;
        await prisma.designation.upsert({
          where: { title: trimmed },
          update: { departmentId: department.id },
          create: {
            title: trimmed,
            roleLevel: RoleLevel.BRANCH_STAFF,
            departmentId: department.id,
          },
        });
      }
    }

    revalidatePath("/admin/departments");
    revalidatePath("/admin/employees");

    return { success: true, data: department };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create department";
    return { success: false, error: message };
  }
}

export async function updateDepartmentAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageDepartments");

    const parsed = departmentSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const currentDept = await prisma.department.findUnique({
      where: { id },
    });
    if (!currentDept) {
      return { success: false, error: "Department not found" };
    }

    const { name, code, description, departmentHeadId, designations } = parsed.data;

    // Check code uniqueness
    if (code !== currentDept.code) {
      const existingCode = await prisma.department.findUnique({
        where: { code },
      });
      if (existingCode) {
        return {
          success: false,
          error: `Department code "${code}" is already in use.`,
          fieldErrors: { code: "Code must be unique" },
        };
      }
    }

    // Check name uniqueness
    if (name.toLowerCase() !== currentDept.name.toLowerCase()) {
      const existingName = await prisma.department.findFirst({
        where: {
          name: { equals: name, mode: "insensitive" },
          NOT: { id },
        },
      });
      if (existingName) {
        return {
          success: false,
          error: `Department "${name}" already exists.`,
          fieldErrors: { name: "Name must be unique" },
        };
      }
    }

    // Verify Department Head if changed
    if (departmentHeadId && departmentHeadId !== currentDept.departmentHeadId) {
      const headUser = await prisma.user.findUnique({
        where: { id: departmentHeadId },
        include: { managedDepartment: true },
      });
      if (!headUser) {
        return {
          success: false,
          error: "Selected Department Head not found",
          fieldErrors: { departmentHeadId: "User not found" },
        };
      }
      if (headUser.managedDepartment && headUser.managedDepartment.id !== id) {
        return {
          success: false,
          error: `User is already heading department "${headUser.managedDepartment.name}"`,
          fieldErrors: { departmentHeadId: "User already heads another department" },
        };
      }
    }

    const updated = await prisma.department.update({
      where: { id },
      data: {
        name,
        code,
        description: description || null,
        departmentHeadId: departmentHeadId || null,
      },
    });

    if (designations) {
      const currentDesList = await prisma.designation.findMany({
        where: { departmentId: id },
        select: { id: true, title: true },
      });
      const submittedTitles = designations.map((t) => t.trim().toLowerCase()).filter(Boolean);

      // Unlink designations removed from this department
      for (const cur of currentDesList) {
        if (!submittedTitles.includes(cur.title.toLowerCase())) {
          await prisma.designation.update({
            where: { id: cur.id },
            data: { departmentId: null },
          });
        }
      }

      // Upsert / Link submitted designations to this department
      for (const rawTitle of designations) {
        const trimmed = rawTitle.trim();
        if (!trimmed) continue;
        await prisma.designation.upsert({
          where: { title: trimmed },
          update: { departmentId: id },
          create: {
            title: trimmed,
            roleLevel: RoleLevel.BRANCH_STAFF,
            departmentId: id,
          },
        });
      }
    }

    revalidatePath("/admin/departments");
    revalidatePath("/admin/employees");

    return { success: true, data: updated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update department";
    return { success: false, error: message };
  }
}

export async function deleteDepartmentAction(id: string): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canManageDepartments");

    const department = await prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true },
        },
      },
    });

    if (!department) {
      return { success: false, error: "Department not found" };
    }

    if (department._count.users > 0) {
      return {
        success: false,
        error: `Cannot delete department "${department.name}" because it currently has ${department._count.users} employee(s) assigned. Please transfer employees first.`,
      };
    }

    await prisma.department.delete({
      where: { id },
    });

    revalidatePath("/admin/departments");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: { message: `Department "${department.name}" deleted successfully.` },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete department";
    return { success: false, error: message };
  }
}
