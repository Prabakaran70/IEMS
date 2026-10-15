import { prisma } from "@/lib/prisma";

export interface ApproverPreviewInfo {
  approverId: string;
  approverName: string;
  approverRole: string;
  isEscalated: boolean;
  escalationReason?: string;
}

/**
 * Dynamically resolves the exact approver ID for any user's leave request
 * based on role hierarchy and active availability (e.g. manager on leave fallback).
 */
export async function resolveLeaveApprover(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      designation: true,
      branch: {
        include: {
          branchManager: true,
          cluster: {
            include: { clusterManager: true },
          },
        },
      },
      managedCluster: true,
    },
  });

  if (!user) throw new Error("User not found");

  const role = user.designation.roleLevel;

  // 1. Branch Staff (ABM, CSO, SSO, SO, Cashier, etc.)
  if (role === "BRANCH_STAFF") {
    const branchManager = user.branch?.branchManager;
    if (!branchManager) {
      // Fallback: If no BM is assigned, route directly to Cluster Manager
      const cmId = user.branch?.cluster?.clusterManagerId;
      if (!cmId) throw new Error("No Branch Manager or Cluster Manager found.");
      return cmId;
    }

    // AUTO-FALLBACK: If Branch Manager is currently ON_LEAVE, escalate to Cluster Manager
    if (branchManager.status === "ON_LEAVE") {
      const cmId = user.branch?.cluster?.clusterManagerId;
      if (cmId) return cmId;
    }

    return branchManager.id;
  }

  // 2. Branch Manager (BM)
  if (role === "BRANCH_MANAGER") {
    const cmId = user.branch?.cluster?.clusterManagerId;
    if (!cmId) {
      // Fallback to Super Admin if Cluster Manager is unassigned
      const admin = await prisma.user.findFirst({
        where: { designation: { roleLevel: "SUPER_ADMIN" } },
      });
      if (!admin) throw new Error("No Cluster Manager or Super Admin found.");
      return admin.id;
    }
    return cmId;
  }

  // 3. Cluster Manager (CM)
  if (role === "CLUSTER_MANAGER") {
    const admin = await prisma.user.findFirst({
      where: { designation: { roleLevel: "SUPER_ADMIN" } },
    });
    if (!admin) throw new Error("No Super Admin found to approve Cluster Manager leave.");
    return admin.id;
  }

  // 4. Super Admin
  return user.id; // Self-approval or default
}

/**
 * Returns formatted details for the leave application preview hint.
 */
export async function getLeaveApproverPreview(userId: string): Promise<ApproverPreviewInfo> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      designation: true,
      branch: {
        include: {
          branchManager: true,
          cluster: {
            include: { clusterManager: true },
          },
        },
      },
      managedCluster: true,
    },
  });

  if (!user) {
    return {
      approverId: "",
      approverName: "System Administrator",
      approverRole: "SUPER_ADMIN",
      isEscalated: false,
    };
  }

  const role = user.designation.roleLevel;

  if (role === "BRANCH_STAFF") {
    const bm = user.branch?.branchManager;
    if (bm && bm.status === "ON_LEAVE") {
      const cm = user.branch?.cluster?.clusterManager;
      if (cm) {
        return {
          approverId: cm.id,
          approverName: cm.name,
          approverRole: "Cluster Manager",
          isEscalated: true,
          escalationReason: `Branch Manager (${bm.name}) is ON_LEAVE. Auto-escalated to Cluster Manager.`,
        };
      }
    }

    if (bm) {
      return {
        approverId: bm.id,
        approverName: bm.name,
        approverRole: "Branch Manager",
        isEscalated: false,
      };
    }

    const cm = user.branch?.cluster?.clusterManager;
    if (cm) {
      return {
        approverId: cm.id,
        approverName: cm.name,
        approverRole: "Cluster Manager",
        isEscalated: true,
        escalationReason: "Branch Manager unassigned. Auto-routed to Cluster Manager.",
      };
    }
  }

  if (role === "BRANCH_MANAGER") {
    const cm = user.branch?.cluster?.clusterManager;
    if (cm) {
      return {
        approverId: cm.id,
        approverName: cm.name,
        approverRole: "Cluster Manager",
        isEscalated: false,
      };
    }
  }

  if (role === "CLUSTER_MANAGER") {
    const admin = await prisma.user.findFirst({
      where: { designation: { roleLevel: "SUPER_ADMIN" } },
    });
    if (admin) {
      return {
        approverId: admin.id,
        approverName: admin.name,
        approverRole: "Super Admin / HR Head",
        isEscalated: false,
      };
    }
  }

  return {
    approverId: user.id,
    approverName: "Self / Executive Root",
    approverRole: "Super Admin",
    isEscalated: false,
  };
}
