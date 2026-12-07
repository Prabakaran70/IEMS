import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";

export interface ApproverOption {
  id: string;
  name: string;
  employeeId: string;
  designationTitle: string;
  roleLevel: string;
  departmentId?: string | null;
  departmentName?: string | null;
  isHead: boolean;
}

export interface DepartmentApproversGroup {
  id: string;
  name: string;
  code: string;
  approvers: ApproverOption[];
}

export interface ApproverDirectoryData {
  departments: DepartmentApproversGroup[];
  executiveApprovers: ApproverOption[];
  userDefault: {
    departmentId: string | null;
    approverId: string;
    approverName: string;
    approverRole: string;
  };
}

/**
 * Returns a structured directory of eligible approvers grouped by Department,
 * along with global Executive approvers (Super Admin / HR Manager),
 * and the calculated default approver for the given user.
 */
export async function getApproverDirectory(
  userId: string
): Promise<ApproverDirectoryData> {
  // 1-3. Fetch current user, departments, and executive approvers in parallel
  const [currentUser, allDepartments, executiveUsers] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        designation: true,
        department: {
          include: {
            departmentHead: {
              include: { designation: true },
            },
          },
        },
        branch: {
          include: {
            branchManager: {
              include: { designation: true },
            },
            cluster: {
              include: {
                clusterManager: {
                  include: { designation: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.department.findMany({
      include: {
        departmentHead: {
          include: { designation: true },
        },
        users: {
          where: {
            status: "ACTIVE",
            id: { not: userId }, // Exclude applicant themselves
          },
          include: {
            designation: true,
            appRole: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        status: "ACTIVE",
        id: { not: userId },
        OR: [
          { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          {
            designation: {
              title: { contains: "HR Manager", mode: "insensitive" },
            },
          },
          {
            appRole: {
              name: { contains: "HR Manager", mode: "insensitive" },
            },
          },
        ],
      },
      include: {
        designation: true,
        department: true,
      },
    }),
  ]);

  if (!currentUser) {
    throw new Error("User not found");
  }

  const executiveApprovers: ApproverOption[] = executiveUsers.map((u) => ({
    id: u.id,
    name: u.name,
    employeeId: u.employeeId,
    designationTitle: u.designation.title,
    roleLevel: u.designation.roleLevel === RoleLevel.SUPER_ADMIN ? RoleLevel.SUPER_ADMIN : (u.roleLevel ?? u.designation.roleLevel),
    departmentId: u.departmentId,
    departmentName: u.department?.name,
    isHead: true,
  }));

  // 4. Map departments and filter eligible approvers
  const departments: DepartmentApproversGroup[] = allDepartments.map((dept) => {
    const approverList: ApproverOption[] = [];
    const seenIds = new Set<string>();

    // Add Department Head first if present
    if (dept.departmentHead && dept.departmentHead.id !== userId) {
      seenIds.add(dept.departmentHead.id);
      approverList.push({
        id: dept.departmentHead.id,
        name: dept.departmentHead.name,
        employeeId: dept.departmentHead.employeeId,
        designationTitle: dept.departmentHead.designation.title,
        roleLevel: dept.departmentHead.designation.roleLevel === RoleLevel.SUPER_ADMIN ? RoleLevel.SUPER_ADMIN : (dept.departmentHead.roleLevel ?? dept.departmentHead.designation.roleLevel),
        departmentId: dept.id,
        departmentName: dept.name,
        isHead: true,
      });
    }

    // Add other members in department who have management / lead / approval authority
    for (const u of dept.users) {
      if (seenIds.has(u.id)) continue;

      const title = (u.designation.title || "").toLowerCase();
      const roleName = (u.appRole?.name || "").toLowerCase();
      const userRoleLevel =
        u.designation.roleLevel === RoleLevel.SUPER_ADMIN
          ? RoleLevel.SUPER_ADMIN
          : (u.roleLevel ?? u.designation.roleLevel);
      const isManagerOrAdmin =
      userRoleLevel === RoleLevel.SUPER_ADMIN ||
        userRoleLevel === RoleLevel.CLUSTER_MANAGER ||
        userRoleLevel === RoleLevel.BRANCH_MANAGER ||
        userRoleLevel === RoleLevel.MANAGER;

      const isLeadOrManagerTitle =
        title.includes("manager") ||
        title.includes("head") ||
        title.includes("lead") ||
        title.includes("director") ||
        title.includes("supervisor") ||
        title.includes("executive") ||
        roleName.includes("manager") ||
        roleName.includes("head");

      const hasApprovePerm =
        u.appRole?.canApproveLeaves === true ||
        u.appRole?.canApproveOnDuty === true;

      // In small teams or newly formed departments with few users, allow members as selectable approvers
      if (isManagerOrAdmin || isLeadOrManagerTitle || hasApprovePerm || dept.users.length <= 3) {
        seenIds.add(u.id);
        approverList.push({
          id: u.id,
          name: u.name,
          employeeId: u.employeeId,
          designationTitle: u.designation.title,
          roleLevel: userRoleLevel,
          departmentId: dept.id,
          departmentName: dept.name,
          isHead: dept.departmentHeadId === u.id,
        });
      }
    }

    return {
      id: dept.id,
      name: dept.name,
      code: dept.code,
      approvers: approverList,
    };
  });

  // 5. Calculate default approver for this user
  let defaultDeptId = currentUser.departmentId || null;
  let defaultApproverId = "";
  let defaultApproverName = "Super Admin";
  let defaultApproverRole = "Executive Root";

  // Branch staff default: Branch Manager -> Cluster Manager
  if (currentUser.branchId && currentUser.branch) {
    const bm = currentUser.branch.branchManager;
    const cm = currentUser.branch.cluster?.clusterManager;

    if (bm && bm.id !== userId && bm.status !== "ON_LEAVE") {
      defaultApproverId = bm.id;
      defaultApproverName = bm.name;
      defaultApproverRole = "Branch Manager";
    } else if (cm && cm.id !== userId) {
      defaultApproverId = cm.id;
      defaultApproverName = cm.name;
      defaultApproverRole = "Cluster Manager";
    }
  }

  // Head Office staff default: Department Head
  if (!defaultApproverId && currentUser.department) {
    const head = currentUser.department.departmentHead;
    if (head && head.id !== userId) {
      defaultApproverId = head.id;
      defaultApproverName = head.name;
      defaultApproverRole = `${currentUser.department.name} Head`;
    }
  }

  // Fallback default: First executive approver (HR Manager or Super Admin)
  if (!defaultApproverId && executiveApprovers.length > 0) {
    const primary = executiveApprovers[0];
    defaultApproverId = primary.id;
    defaultApproverName = primary.name;
    defaultApproverRole = primary.designationTitle;
  }

  // Final fallback to user themselves or admin
  if (!defaultApproverId) {
    const admin = await prisma.user.findFirst({
      where: { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
    });
    defaultApproverId = admin?.id || currentUser.id;
    defaultApproverName = admin?.name || "System Admin";
    defaultApproverRole = "Super Admin";
  }

  return {
    departments,
    executiveApprovers,
    userDefault: {
      departmentId: defaultDeptId,
      approverId: defaultApproverId,
      approverName: defaultApproverName,
      approverRole: defaultApproverRole,
    },
  };
}
