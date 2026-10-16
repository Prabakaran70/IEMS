"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { requireSuperAdminSession, ActionResponse } from "@/lib/action-utils";

const createClusterSchema = z.object({
  name: z
    .string()
    .min(2, "Cluster name must be at least 2 characters")
    .max(100, "Cluster name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  clusterManagerId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
});

const assignClusterManagerSchema = z.object({
  clusterId: z.string().min(1, "Cluster ID is required"),
  clusterManagerId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
});

export async function createClusterAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const parsed = createClusterSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, clusterManagerId } = parsed.data;

    // Check unique cluster name
    const existing = await prisma.cluster.findFirst({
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
        error: `Cluster "${name}" already exists.`,
        fieldErrors: { name: "A cluster with this name already exists" },
      };
    }

    // If cluster manager selected, validate user & role
    if (clusterManagerId) {
      const candidate = await prisma.user.findUnique({
        where: { id: clusterManagerId },
        include: { designation: true, managedCluster: true },
      });

      if (!candidate) {
        return {
          success: false,
          error: "Selected manager does not exist",
          fieldErrors: { clusterManagerId: "Selected manager not found" },
        };
      }

      if (candidate.designation.roleLevel !== RoleLevel.CLUSTER_MANAGER) {
        return {
          success: false,
          error: "Selected user is not designated as a Cluster Manager",
          fieldErrors: {
            clusterManagerId: "User must hold a Cluster Manager designation",
          },
        };
      }

      if (candidate.managedCluster) {
        return {
          success: false,
          error: `User is already managing cluster "${candidate.managedCluster.name}"`,
          fieldErrors: {
            clusterManagerId: "User is already assigned to lead another cluster",
          },
        };
      }
    }

    const cluster = await prisma.cluster.create({
      data: {
        name,
        clusterManagerId: clusterManagerId || null,
      },
      include: {
        clusterManager: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
      },
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: cluster,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create cluster";
    return { success: false, error: message };
  }
}

export async function assignClusterManagerAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const parsed = assignClusterManagerSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { clusterId, clusterManagerId } = parsed.data;

    const cluster = await prisma.cluster.findUnique({
      where: { id: clusterId },
    });

    if (!cluster) {
      return { success: false, error: "Cluster not found" };
    }

    if (clusterManagerId) {
      const candidate = await prisma.user.findUnique({
        where: { id: clusterManagerId },
        include: { designation: true, managedCluster: true },
      });

      if (!candidate) {
        return {
          success: false,
          error: "Selected user not found",
          fieldErrors: { clusterManagerId: "User not found" },
        };
      }

      if (candidate.designation.roleLevel !== RoleLevel.CLUSTER_MANAGER) {
        return {
          success: false,
          error: "User is not designated as a Cluster Manager",
          fieldErrors: {
            clusterManagerId: "User must hold a Cluster Manager designation",
          },
        };
      }

      if (
        candidate.managedCluster &&
        candidate.managedCluster.id !== clusterId
      ) {
        return {
          success: false,
          error: `User is already managing cluster "${candidate.managedCluster.name}"`,
          fieldErrors: {
            clusterManagerId: "User is already leading another cluster",
          },
        };
      }
    }

    const updated = await prisma.cluster.update({
      where: { id: clusterId },
      data: {
        clusterManagerId: clusterManagerId || null,
      },
      include: {
        clusterManager: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
      },
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to assign cluster manager";
    return { success: false, error: message };
  }
}

export async function updateClusterAction(
  id: string,
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const parsed = createClusterSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, clusterManagerId } = parsed.data;

    const currentCluster = await prisma.cluster.findUnique({
      where: { id },
    });
    if (!currentCluster) {
      return { success: false, error: "Cluster not found" };
    }

    // Check unique cluster name
    const existing = await prisma.cluster.findFirst({
      where: {
        name: {
          equals: name,
          mode: "insensitive",
        },
        NOT: { id },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `Cluster "${name}" already exists.`,
        fieldErrors: { name: "Another cluster with this name already exists" },
      };
    }

    // If cluster manager selected, validate
    if (clusterManagerId && clusterManagerId !== currentCluster.clusterManagerId) {
      const candidate = await prisma.user.findUnique({
        where: { id: clusterManagerId },
        include: { designation: true, managedCluster: true },
      });

      if (!candidate) {
        return {
          success: false,
          error: "Selected manager does not exist",
          fieldErrors: { clusterManagerId: "Selected manager not found" },
        };
      }

      if (candidate.designation.roleLevel !== RoleLevel.CLUSTER_MANAGER) {
        return {
          success: false,
          error: "Selected user is not designated as a Cluster Manager",
          fieldErrors: {
            clusterManagerId: "User must hold a Cluster Manager designation",
          },
        };
      }

      if (candidate.managedCluster && candidate.managedCluster.id !== id) {
        return {
          success: false,
          error: `User is already managing cluster "${candidate.managedCluster.name}"`,
          fieldErrors: {
            clusterManagerId: "User is already assigned to lead another cluster",
          },
        };
      }
    }

    const updated = await prisma.cluster.update({
      where: { id },
      data: {
        name,
        clusterManagerId: clusterManagerId || null,
      },
      include: {
        clusterManager: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
          },
        },
      },
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update cluster";
    return { success: false, error: message };
  }
}

export async function deleteClusterAction(
  id: string,
  unlinkBranches: boolean = false
): Promise<ActionResponse> {
  try {
    await requireSuperAdminSession();

    const cluster = await prisma.cluster.findUnique({
      where: { id },
      include: {
        _count: {
          select: { branches: true },
        },
      },
    });

    if (!cluster) {
      return { success: false, error: "Cluster not found" };
    }

    if (cluster._count.branches > 0 && !unlinkBranches) {
      return {
        success: false,
        error: `Cannot delete cluster "${cluster.name}" because it still has ${cluster._count.branches} branch(es) assigned. Please reassign or choose to unlink branches.`,
      };
    }

    // Unlink branches if any
    if (cluster._count.branches > 0 && unlinkBranches) {
      await prisma.branch.updateMany({
        where: { clusterId: id },
        data: { clusterId: null },
      });
    }

    // Unlink cluster manager
    if (cluster.clusterManagerId) {
      await prisma.cluster.update({
        where: { id },
        data: { clusterManagerId: null },
      });
    }

    await prisma.cluster.delete({
      where: { id },
    });

    revalidatePath("/admin/branches");
    revalidatePath("/admin/employees");

    return {
      success: true,
      data: { message: `Cluster "${cluster.name}" deleted successfully.` },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete cluster";
    return { success: false, error: message };
  }
}

