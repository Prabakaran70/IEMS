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
      department: {
        include: {
          departmentHead: true,
        },
      },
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

  const role = user.roleLevel ?? user.designation.roleLevel;

  // 1. Head Office Staff (No branch assignment, belongs to Department)
  if (!user.branchId) {
    if (user.department?.departmentHeadId && user.department.departmentHeadId !== user.id) {
      return user.department.departmentHeadId;
    }
    // Fallback to HR Manager
    const hrManager = await prisma.user.findFirst({
      where: {
        id: { not: user.id },
        OR: [
          { designation: { title: { contains: "HR Manager", mode: "insensitive" } } },
          { appRole: { name: { contains: "HR Manager", mode: "insensitive" } } },
        ],
      },
    });
    if (hrManager) return hrManager.id;

    // Fallback to Super Admin
    const admin = await prisma.user.findFirst({
      where: { id: { not: user.id }, designation: { roleLevel: "SUPER_ADMIN" } },
    });
    if (admin) return admin.id;

    return user.id;
  }

    // 2. Branch Staff / Manager (non-Branch-Manager)
    if (role === "BRANCH_STAFF" || role === "STAFF" || role === "MANAGER") {
      const branchManager = user.branch?.branchManager;
      if (!branchManager) {
        // Fallback: If no BM is assigned, route directly to Cluster Manager
        const cmId = user.branch?.cluster?.clusterManagerId;
        if (!cmId) {
          // Fallback to HR Manager or Super Admin if no CM
          const admin = await prisma.user.findFirst({
            where: { designation: { roleLevel: "SUPER_ADMIN" } },
          });
          if (admin) return admin.id;
          throw new Error("No Branch Manager, Cluster Manager, or Super Admin found.");
        }
        return cmId;
      }

      // AUTO-FALLBACK: If Branch Manager is currently ON_LEAVE, escalate to Cluster Manager
      if (branchManager.status === "ON_LEAVE") {
        const cmId = user.branch?.cluster?.clusterManagerId;
        if (cmId) return cmId;
      }

      return branchManager.id;
    }

    // 3. Branch Manager (BM)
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

    // 4. Cluster Manager (CM)
    if (role === "CLUSTER_MANAGER") {
      const admin = await prisma.user.findFirst({
        where: { designation: { roleLevel: "SUPER_ADMIN" } },
      });
      if (!admin) throw new Error("No Super Admin found to approve Cluster Manager leave.");
      return admin.id;
    }

    // 5. Super Admin / Executive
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
        department: {
          include: {
            departmentHead: true,
          },
        },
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

    // 1. Head Office Staff (No branch assignment, belongs to Department)
    if (!user.branchId) {
      if (user.department?.departmentHead && user.department.departmentHead.id !== user.id) {
        return {
          approverId: user.department.departmentHead.id,
          approverName: user.department.departmentHead.name,
          approverRole: `${user.department.name} Head`,
          isEscalated: false,
        };
      }

      // Fallback to HR Manager
      const hrManager = await prisma.user.findFirst({
        where: {
          id: { not: user.id },
          OR: [
            { designation: { title: { contains: "HR Manager", mode: "insensitive" } } },
            { appRole: { name: { contains: "HR Manager", mode: "insensitive" } } },
          ],
        },
      });
      if (hrManager) {
        return {
          approverId: hrManager.id,
          approverName: hrManager.name,
          approverRole: "HR Manager",
          isEscalated: true,
          escalationReason: "Direct Department Head unassigned. Routed to HR Manager.",
        };
      }

      // Fallback to Super Admin
      const admin = await prisma.user.findFirst({
        where: { id: { not: user.id }, designation: { roleLevel: "SUPER_ADMIN" } },
      });
      if (admin) {
        return {
          approverId: admin.id,
          approverName: admin.name,
          approverRole: "Super Admin",
          isEscalated: false,
        };
      }
    }

    const role = user.roleLevel ?? user.designation.roleLevel;

      if (role === "BRANCH_STAFF" || role === "STAFF" || role === "MANAGER") {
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
