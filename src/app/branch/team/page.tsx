import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { RoleLevel, LeaveStatus, OnDutyStatus } from "@prisma/client";
import { BranchTeamClient, StaffMemberItem, BranchOptionItem } from "./branch-team-client";

interface PageProps {
  searchParams: Promise<{ branchId?: string }>;
}

export default async function BranchTeamPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const resolvedParams = await searchParams;
  const user = session.user;

  let canSwitchBranch = false;
  let branchesList: BranchOptionItem[] = [];
  let selectedBranchId: string | null = null;

  if (user.roleLevel === RoleLevel.SUPER_ADMIN) {
    canSwitchBranch = true;
    const allBranches = await prisma.branch.findMany({
      include: {
        cluster: true,
      },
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
  } else if (user.roleLevel === RoleLevel.CLUSTER_MANAGER) {
    canSwitchBranch = true;
    // Find cluster managed by this user or user's clusterId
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
    // Branch Manager or Branch Staff
    canSwitchBranch = false;
    selectedBranchId = user.branchId;
  }

  // Fetch target branch details
  let currentBranch = null;
  if (selectedBranchId) {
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

  // Fetch all staff members assigned to this branch
  let staffList: StaffMemberItem[] = [];
  if (selectedBranchId) {
    const rawStaff = await prisma.user.findMany({
      where: {
        branchId: selectedBranchId,
      },
      include: {
        designation: true,
        product: true,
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
          roleLevel: s.designation.roleLevel,
        },
        product: s.product
          ? {
              id: s.product.id,
              name: s.product.name,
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
      />
    </AppShell>
  );
}
