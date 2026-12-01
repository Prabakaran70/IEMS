import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { RoleLevel, LeaveStatus, OnDutyStatus, Prisma } from "@prisma/client";
import { isDepartmentManager } from "@/lib/rbac";
import {
  BranchTeamClient,
  StaffMemberItem,
  BranchOptionItem,
} from "./branch-team-client";

interface PageProps {
  searchParams: Promise<{ branchId?: string; departmentId?: string }>;
}

export default async function BranchTeamPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const resolvedParams = await searchParams;
  const user = session.user;

  let canSwitchBranch = false;
  let branchesList: BranchOptionItem[] = [];
  let selectedBranchId: string | null = null;
  let selectedDepartmentId: string | null = null;
  let scopeType: "BRANCH" | "DEPARTMENT" = "BRANCH";
  let departmentInfo: { id: string; name: string; headName: string | null } | null = null;
  let currentBranch = null;

  const isDeptMgr = isDepartmentManager(user);

  if (isDeptMgr) {
    // 1. Department Manager (e.g. Admin Manager, IT Manager, HR Manager, Operations Manager)
    scopeType = "DEPARTMENT";

    // Look up current user from database to ensure freshest departmentId and managedDepartment
    let dbUser = null;
    if (user.id) {
      dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        include: { department: true, managedDepartment: true, designation: true },
      });
    }

    selectedDepartmentId =
      dbUser?.departmentId ??
      dbUser?.managedDepartment?.id ??
      user.departmentId ??
      null;

    // Smart fallback: If department is still not linked, infer from designation
    if (!selectedDepartmentId) {
      const desTitle = (dbUser?.designation?.title || user.designationTitle || "").toLowerCase();
      let deptQuery: Prisma.DepartmentWhereInput | null = null;
      if (desTitle.includes("hr") || desTitle.includes("human resources")) {
        deptQuery = { OR: [{ code: { equals: "HR", mode: "insensitive" } }, { name: { contains: "Human Resources", mode: "insensitive" } }] };
      } else if (desTitle.includes("it") || desTitle.includes("information technology")) {
        deptQuery = { OR: [{ code: { equals: "IT", mode: "insensitive" } }, { name: { contains: "Information Technology", mode: "insensitive" } }] };
      } else if (desTitle.includes("admin")) {
        deptQuery = { OR: [{ code: { equals: "ADMIN", mode: "insensitive" } }, { name: { contains: "Administration", mode: "insensitive" } }] };
      } else if (desTitle.includes("operation")) {
        deptQuery = { OR: [{ code: { equals: "OPS", mode: "insensitive" } }, { name: { contains: "Operation", mode: "insensitive" } }] };
      }
      if (deptQuery) {
        const matchedDept = await prisma.department.findFirst({
          where: deptQuery,
          include: { departmentHead: true },
        });
        if (matchedDept) {
          selectedDepartmentId = matchedDept.id;
          departmentInfo = {
            id: matchedDept.id,
            name: matchedDept.name,
            headName: (matchedDept as any).departmentHead?.name || user.name || "Manager",
          };
        }
      }
    }

    if (selectedDepartmentId && !departmentInfo) {
      const deptRecord = await prisma.department.findUnique({
        where: { id: selectedDepartmentId },
        include: { departmentHead: true },
      });
      if (deptRecord) {
        departmentInfo = {
          id: deptRecord.id,
          name: deptRecord.name,
          headName: deptRecord.departmentHead?.name || user.name || "Manager",
        };
      }
    }
  } else if (user.roleLevel === RoleLevel.SUPER_ADMIN) {
    // 2. Super Admin can view by Branch or Department
    if (resolvedParams.departmentId) {
      scopeType = "DEPARTMENT";
      selectedDepartmentId = resolvedParams.departmentId;
      const deptRecord = await prisma.department.findUnique({
        where: { id: selectedDepartmentId },
        include: { departmentHead: true },
      });
      if (deptRecord) {
        departmentInfo = {
          id: deptRecord.id,
          name: deptRecord.name,
          headName: deptRecord.departmentHead?.name || "Manager",
        };
      }
    } else {
      scopeType = "BRANCH";
      canSwitchBranch = true;
      const allBranches = await prisma.branch.findMany({
        include: { cluster: true },
        orderBy: { name: "asc" },
      });

      branchesList = allBranches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        clusterName: b.cluster?.name || "Independent",
      }));

      selectedBranchId =
        resolvedParams.branchId ||
        user.branchId ||
        allBranches[0]?.id ||
        null;
    }
  } else if (user.roleLevel === RoleLevel.CLUSTER_MANAGER) {
    // 3. Cluster Manager
    scopeType = "BRANCH";
    canSwitchBranch = true;
    const cluster = await prisma.cluster.findFirst({
      where: {
        OR: [
          { clusterManagerId: user.id },
          { id: user.clusterId || undefined },
        ],
      },
      include: {
        branches: {
          include: { cluster: true },
          orderBy: { name: "asc" },
        },
      },
    });

    if (cluster) {
      branchesList = cluster.branches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        clusterName: b.cluster?.name || cluster.name || "Independent",
      }));

      selectedBranchId =
        resolvedParams.branchId ||
        user.branchId ||
        cluster.branches[0]?.id ||
        null;
    }
  } else {
    // 4. Branch Manager or Staff
    scopeType = "BRANCH";
    canSwitchBranch = false;
    selectedBranchId = user.branchId;
  }

  // Fetch target branch details if in branch mode
  if (scopeType === "BRANCH" && selectedBranchId) {
    const branchRecord = await prisma.branch.findUnique({
      where: { id: selectedBranchId },
      include: {
        cluster: true,
        branchManager: true,
      },
    });

    if (branchRecord) {
      currentBranch = {
        id: branchRecord.id,
        name: branchRecord.name,
        code: branchRecord.code,
        clusterName: branchRecord.cluster?.name || "Independent",
        managerName: branchRecord.branchManager?.name || null,
        managerEmail: branchRecord.branchManager?.email || null,
        managerPhone: branchRecord.branchManager?.phone || null,
      };
    }
  }

  // Build target query condition
  let staffList: StaffMemberItem[] = [];
  const queryCondition =
    scopeType === "DEPARTMENT" && selectedDepartmentId
      ? { departmentId: selectedDepartmentId }
      : scopeType === "BRANCH" && selectedBranchId
        ? { branchId: selectedBranchId }
        : null;

  if (queryCondition) {
    const rawStaff = await prisma.user.findMany({
      where: queryCondition,
      include: {
        designation: true,
        product: true,
        branch: true,
      },
      orderBy: [
        { designation: { roleLevel: "asc" } },
        { name: "asc" },
      ],
    });

    const staffIds = rawStaff.map((s) => s.id);

    // Fetch today's records
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayDateOnly = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    const [todayAttendances, todayLeaves, todayODs] = await Promise.all([
      prisma.attendance.findMany({
        where: {
          userId: { in: staffIds },
          date: todayDateOnly,
        },
      }),
      prisma.leaveRequest.findMany({
        where: {
          userId: { in: staffIds },
          status: LeaveStatus.APPROVED,
          startDate: { lte: todayDateOnly },
          endDate: { gte: todayDateOnly },
        },
      }),
      prisma.onDutyRequest.findMany({
        where: {
          userId: { in: staffIds },
          status: OnDutyStatus.APPROVED,
          OR: [
            { dutyDate: todayDateOnly },
            { createdAt: { gte: todayStart } },
          ],
        },
      }),
    ]);

    const attendanceMap = new Map(todayAttendances.map((a) => [a.userId, a]));
    const leaveMap = new Map(todayLeaves.map((l) => [l.userId, l]));
    const odMap = new Map(todayODs.map((o) => [o.userId, o]));

    staffList = rawStaff.map((s) => {
      const att = attendanceMap.get(s.id);
      const lv = leaveMap.get(s.id);
      const od = odMap.get(s.id);

      return {
        id: s.id,
        name: s.name,
        employeeId: s.employeeId,
        email: s.email,
        phone: s.phone,
        designation: {
          id: s.designation.id,
          title: s.designation.title,
          roleLevel: s.designation.roleLevel === RoleLevel.SUPER_ADMIN ? RoleLevel.SUPER_ADMIN : (s.roleLevel ?? s.designation.roleLevel),
        },
        product: s.product
          ? {
            id: s.product.id,
            name: s.product.name,
          }
          : null,
        branch: s.branch
          ? {
            name: s.branch.name,
            code: s.branch.code,
          }
          : null,
        attendanceToday: att
          ? {
            type: att.type,
            punchInTime: att.punchInTime ? att.punchInTime.toISOString() : null,
            punchOutTime: att.punchOutTime ? att.punchOutTime.toISOString() : null,
          }
          : null,
        activeOD: od
          ? {
            destination: od.destination,
            purpose: od.purpose,
          }
          : null,
        activeLeave: lv
          ? {
            leaveType: lv.leaveType,
          }
          : null,
      };
    });
  }

  // Fetch all unique products for filtering
  const allProducts = await prisma.product.findMany({
    orderBy: { name: "asc" },
  });
  const productsList = allProducts.map((p) => p.name);

  return (
    <AppShell user={session.user}>
      <BranchTeamClient
        currentBranch={currentBranch}
        branchesList={branchesList}
        canSwitchBranch={canSwitchBranch}
        staffList={staffList}
        productsList={productsList}
        scopeType={scopeType}
        departmentInfo={departmentInfo}
      />
    </AppShell>
  );
}
