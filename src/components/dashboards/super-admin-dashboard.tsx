import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Users,
  CalendarCheck,
  Calendar,
  Hourglass,
  Palmtree,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldCheck,
} from "lucide-react";
import {
  RoleLevel,
  UserStatus,
  AttendanceType,
  AttendanceStatus,
  LeaveStatus,
  LeaveType,
  OnDutyStatus,
} from "@prisma/client";
import {
  AttendanceOverviewChart,
  AttendanceDayData,
} from "@/components/dashboards/attendance-overview-chart";
import {
  LeaveSummaryChart,
  LeaveBreakdown,
} from "@/components/dashboards/leave-summary-chart";
import {
  SuperAdminClusterTable,
  ClusterStat,
} from "@/components/dashboards/super-admin-cluster-table";
import {
  TodayLeaveApprovalsCard,
  TodayApprovalItem,
  TodayApprovalsMetrics,
} from "@/components/dashboards/today-leave-approvals-card";
import { getTodayDateBounds } from "@/lib/leave-approval-utils";

interface SuperAdminDashboardProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    employeeId: string;
    roleLevel: RoleLevel;
    designationTitle: string;
    branchId: string | null;
    clusterId: string | null;
    productId: string | null;
  };
}

export async function SuperAdminDashboard({ user }: SuperAdminDashboardProps) {
  const now = new Date();
  const todayBounds = getTodayDateBounds(now);
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();

  const todayUtc = new Date(Date.UTC(todayY, todayM, todayD));
  const todayStart = new Date(todayY, todayM, todayD, 0, 0, 0, 0);
  const todayEnd = new Date(todayY, todayM, todayD, 23, 59, 59, 999);

  // Calculate current week Monday to Sunday
  const d = new Date(now);
  const dayOfWeek = d.getDay(); // 0 is Sun, 1 is Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayDate = new Date(d);
  mondayDate.setDate(d.getDate() + diffToMonday);

  const weekDays: { day: string; date: Date; dateLabel: string; dateStr: string }[] = [];
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (let i = 0; i < 7; i++) {
    const cur = new Date(mondayDate);
    cur.setDate(mondayDate.getDate() + i);
    const y = cur.getFullYear();
    const m = cur.getMonth();
    const dt = cur.getDate();
    const utcDate = new Date(Date.UTC(y, m, dt));
    const dateStr = `${y}-${String(m + 1).padStart(2, "0")}-${String(dt).padStart(2, "0")}`;
    weekDays.push({
      day: dayNames[i],
      date: utcDate,
      dateLabel: cur.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      dateStr,
    });
  }

  const weekStart = weekDays[0].date;
  const weekEnd = new Date(
    Date.UTC(
      weekDays[6].date.getUTCFullYear(),
      weekDays[6].date.getUTCMonth(),
      weekDays[6].date.getUTCDate(),
      23,
      59,
      59,
      999
    )
  );

  // Month boundary for new joiners calculation
  const startOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));

  // 1. Fetch real-time company-wide metrics
  // Execute queries in small batches to prevent database connection pool exhaustion
  // Batch 1: Headcount & Organization Counts (4 queries)
  const [
    totalActiveUsers,
    usersJoinedThisMonth,
    totalBranches,
    totalClusters,
  ] = await Promise.all([
    // Active Headcount
    prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
    // New Staff this Month
    prisma.user.count({
      where: {
        status: UserStatus.ACTIVE,
        createdAt: { gte: startOfMonth },
      },
    }),
    // Branches and Clusters counts
    prisma.branch.count(),
    prisma.cluster.count(),
  ]);

  // Batch 2: Today's Attendance, Leaves & Approvals (6 queries)
  const [
    attendancesToday,
    leavesToday,
    leavesApprovedThisWeek,
    pendingLeavesCount,
    pendingODCount,
    leaveApprovalsToday,
  ] = await Promise.all([
    // Today's Attendances (searches both normalized UTC date and today's punch-in timestamp)
    prisma.attendance.findMany({
      where: {
        OR: [
          { date: todayUtc },
          { punchInTime: { gte: todayStart, lte: todayEnd } },
        ],
      },
      select: {
        id: true,
        userId: true,
        type: true,
        status: true,
        punchInTime: true,
        date: true,
        user: {
          select: {
            branchId: true,
          },
        },
      },
    }),
    // Today's Approved Leaves
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { lte: todayUtc },
        endDate: { gte: todayUtc },
      },
      select: {
        id: true,
        leaveType: true,
        user: {
          select: {
            branchId: true,
          },
        },
      },
    }),
    // Approved Leaves This Week
    prisma.leaveRequest.count({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { gte: weekStart, lte: weekEnd },
      },
    }),
    // Pending Approvals (Leaves & Outdoor Duty)
    prisma.leaveRequest.count({
      where: { status: LeaveStatus.PENDING },
    }),
    prisma.onDutyRequest.count({
      where: { status: OnDutyStatus.PENDING },
    }),
    // Today's Leave Approvals (covers all levels: Level 1, Level 2, Manager, HR, Super Admin)
    prisma.leaveApproval.findMany({
      where: {
        approvedAt: { gte: todayBounds.queryStart, lte: todayBounds.queryEnd },
      },
      include: {
        leaveRequest: {
          select: {
            id: true,
            leaveType: true,
            startDate: true,
            endDate: true,
            reason: true,
            user: {
              select: {
                id: true,
                name: true,
                employeeId: true,
                branch: { select: { name: true, code: true } },
                department: { select: { name: true } },
              },
            },
          },
        },
        approver: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            designation: { select: { title: true } },
          },
        },
      },
      orderBy: { approvedAt: "desc" },
    }),
  ]);

  // Batch 3: Weekly Telemetry, Regional Clusters & Super Admin Count (4 queries)
  const [
    weeklyAttendances,
    weeklyApprovedLeaves,
    clustersWithBranches,
    superAdminCount,
  ] = await Promise.all([
    // Weekly Attendances for Attendance Overview chart
    prisma.attendance.findMany({
      where: {
        date: {
          gte: weekStart,
          lte: weekEnd,
        },
      },
      select: {
        id: true,
        userId: true,
        date: true,
        status: true,
        type: true,
        punchInTime: true,
      },
    }),
    // Weekly Leaves for Attendance Overview chart
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { lte: weekEnd },
        endDate: { gte: weekStart },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
      },
    }),
    // Regional Clusters & Branches breakdown
    prisma.cluster.findMany({
      include: {
        clusterManager: {
          select: {
            id: true,
            name: true,
            employeeId: true,
            email: true,
            phone: true,
          },
        },
        branches: {
          include: {
            branchManager: {
              select: {
                id: true,
                name: true,
                employeeId: true,
                email: true,
              },
            },
            users: {
              where: { status: UserStatus.ACTIVE },
              select: { id: true },
            },
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: { name: "asc" },
    }),
    // Super Admin Count
    prisma.user.count({
      where: {
        status: UserStatus.ACTIVE,
        designation: { roleLevel: RoleLevel.SUPER_ADMIN },
      },
    }),
  ]);

  // Telemetry computations: deduplicate by userId to ensure unique present count
  const uniquePresentUsers = new Set<string>();
      for (const a of attendancesToday) {
        if (
          a.status === AttendanceStatus.PRESENT ||
          a.status === AttendanceStatus.LATE ||
          a.status === AttendanceStatus.HALF_DAY
    ) {
      uniquePresentUsers.add(a.userId);
}
  }
const totalPresentToday = uniquePresentUsers.size;

const totalLeavesToday = leavesToday.length;
const totalPendingCount = pendingLeavesCount + pendingODCount;

// Leave approval metrics & authorization activity for today
const rawApprovalsToday = leaveApprovalsToday.filter((a) => todayBounds.isToday(a.approvedAt));

// Deduplicate by leaveRequestId + status + approvalLevel to prevent duplicate counting
const seenApprovalKeys = new Set<string>();
const distinctApprovalsToday: typeof rawApprovalsToday = [];

for (const a of rawApprovalsToday) {
  const key = `${a.leaveRequestId}_${a.status}_${a.approvalLevel}`;
  if (!seenApprovalKeys.has(key)) {
    seenApprovalKeys.add(key);
    distinctApprovalsToday.push(a);
  }
}

const approvedTodayList = distinctApprovalsToday.filter((a) => a.status === LeaveStatus.APPROVED);
const rejectedTodayList = distinctApprovalsToday.filter((a) => a.status === LeaveStatus.REJECTED);

const level1Count = approvedTodayList.filter((a) =>
  a.approvalLevel.toLowerCase().includes("level 1")
).length;
const level2Count = approvedTodayList.filter((a) =>
  a.approvalLevel.toLowerCase().includes("level 2")
).length;
const managerCount = approvedTodayList.filter(
  (a) =>
    a.approvalLevel.toLowerCase().includes("manager") &&
    !a.approvalLevel.toLowerCase().includes("level")
).length;
const hrCount = approvedTodayList.filter((a) =>
  a.approvalLevel.toLowerCase().includes("hr")
).length;
const superAdminApprovalsToday = approvedTodayList.filter((a) =>
  a.approvalLevel.toLowerCase().includes("super admin")
).length;
const totalApprovedToday = approvedTodayList.length;

const approvalsMetrics: TodayApprovalsMetrics = {
  totalApprovedToday,
  level1Count,
  level2Count,
  managerCount,
  hrCount,
  superAdminCount: superAdminApprovalsToday,
  pendingLeavesCount,
  rejectedTodayCount: rejectedTodayList.length,
};

const todayApprovalItems: TodayApprovalItem[] = distinctApprovalsToday.map((item) => ({
  id: item.id,
  leaveRequestId: item.leaveRequestId,
  employeeName: item.leaveRequest?.user?.name || "Employee",
  employeeId: item.leaveRequest?.user?.employeeId || "",
  departmentName: item.leaveRequest?.user?.department?.name || null,
  branchName: item.leaveRequest?.user?.branch?.name || null,
  leaveType: item.leaveRequest?.leaveType || "CASUAL",
  approvalLevel: item.approvalLevel,
  approverName: item.approverName || item.approver?.name || "Approver",
  status: item.status,
  approvedAt: item.approvedAt.toISOString(),
  notes: item.notes,
}));

const overallPresentPct =
  totalActiveUsers > 0
    ? ((totalPresentToday / totalActiveUsers) * 100).toFixed(2)
    : "0.00";

// Formatted display date for top-right pill (e.g., "20 May 2025, Tuesday")
const formattedDate = now.toLocaleDateString("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  weekday: "long",
});

// Build daily data for Attendance Overview Chart
const hasAttendanceData = weeklyAttendances.length > 0;
  const weeklyChartData: AttendanceDayData[] = weekDays.map(({ day, date, dateLabel, dateStr }) => {
    const dayAtts = weeklyAttendances.filter((a) => {
      const aDate = new Date(a.date);
      const attStr = aDate.toISOString().split("T")[0];
      const punchInStr = a.punchInTime ? new Date(a.punchInTime).toISOString().split("T")[0] : null;
      return attStr === dateStr || punchInStr === dateStr;
    });

    const presentUsers = new Set<string>();
        dayAtts.forEach((a) => {
          if (
            a.status === AttendanceStatus.PRESENT ||
            a.status === AttendanceStatus.LATE ||
            a.status === AttendanceStatus.HALF_DAY
      ) {
          presentUsers.add(a.userId);
        }
      });
    const present = presentUsers.size;

    const onLeave = weeklyApprovedLeaves.filter((l) => {
      const startStr = new Date(l.startDate).toISOString().split("T")[0];
      const endStr = new Date(l.endDate).toISOString().split("T")[0];
      return dateStr >= startStr && dateStr <= endStr;
    }).length;

    const isPastOrToday = date <= todayUtc;
    const absent =
    isPastOrToday && totalActiveUsers > 0
      ? Math.max(0, totalActiveUsers - present - onLeave)
      : 0;

    return {
      day,
      dateLabel,
      present,
      absent,
      onLeave,
    };
  });

  // Calculate breakdown for Leave Summary Chart
  let casual = 0;
  let sick = 0;
  let privilege = 0;
  let other = 0;

  for (const lv of leavesToday) {
    if (lv.leaveType === LeaveType.CASUAL) {
      casual++;
    } else if (lv.leaveType === LeaveType.SICK) {
      sick++;
    } else if (lv.leaveType === LeaveType.EARNED) {
      privilege++;
    } else {
      other++;
    }
  }

  const leaveBreakdown: LeaveBreakdown = {
    casual,
    sick,
    privilege,
    other,
  };
  const hasLeaveData = leavesToday.length > 0;

  // Map attendances and leaves by branch for granular cluster/branch breakdown
  const branchAttendanceMap = new Map<string, { present: number; field: number }>();
  const branchLeaveMap = new Map<string, number>();

  for (const att of attendancesToday) {
    const bId = (att as any).user?.branchId;
    if (bId) {
      const cur = branchAttendanceMap.get(bId) || { present: 0, field: 0 };
      if (att.type === AttendanceType.ON_DUTY) {
        cur.field += 1;
      }
      cur.present += 1;
      branchAttendanceMap.set(bId, cur);
    }
  }

  for (const lv of leavesToday) {
    const bId = (lv as any).user?.branchId;
    if (bId) {
      branchLeaveMap.set(bId, (branchLeaveMap.get(bId) || 0) + 1);
    }
  }

  // Aggregate cluster rows
  const clusterData: ClusterStat[] = clustersWithBranches.map((cluster) => {
    let clusterTotalStaff = 0;
    let clusterPresent = 0;
    let clusterField = 0;
    let clusterLeave = 0;

    const branchesFormatted = cluster.branches.map((branch) => {
      const staffCount = branch.users.length;
      clusterTotalStaff += staffCount;

      const attInfo = branchAttendanceMap.get(branch.id) || { present: 0, field: 0 };
      const lvCount = branchLeaveMap.get(branch.id) || 0;

      clusterPresent += attInfo.present;
      clusterField += attInfo.field;
      clusterLeave += lvCount;

      const absentCount = Math.max(0, staffCount - attInfo.present - lvCount);
      const branchRate = staffCount > 0 ? ((attInfo.present / staffCount) * 100).toFixed(1) : "0.0";

      return {
        id: branch.id,
        name: branch.name,
        code: branch.code,
        branchManager: branch.branchManager?.name || "Unassigned",
        totalStaff: staffCount,
        present: attInfo.present,
        field: attInfo.field,
        onLeave: lvCount,
        absent: absentCount,
        attendanceRate: branchRate,
      };
    });

    const clusterAbsent = Math.max(0, clusterTotalStaff - clusterPresent - clusterLeave);
    const clusterRate =
      clusterTotalStaff > 0 ? ((clusterPresent / clusterTotalStaff) * 100).toFixed(1) : "0.0";

    return {
      id: cluster.id,
      name: cluster.name,
      clusterManager: cluster.clusterManager?.name || "Unassigned",
      totalBranches: cluster.branches.length,
      totalStaff: clusterTotalStaff,
      present: clusterPresent,
      field: clusterField,
      onLeave: clusterLeave,
      absent: clusterAbsent,
      attendanceRate: clusterRate,
      branches: branchesFormatted,
    };
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Area with Greeting & Live Date Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#111827]">
            Welcome back, {user.name || "Administrator"}! 👋
          </h1>
          <p className="text-xs md:text-sm text-[#6B7280] mt-1">
            Here&apos;s what&apos;s happening with your organization today.
          </p>
        </div>

        {/* Live Date Pill & Super Admin Status */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Link
            href="/admin/settings?tab=super-admin"
            className="flex items-center gap-2 px-3.5 py-2 bg-[#E8F4ED] hover:bg-[#A9D8BC]/40 rounded-xl border border-[#A9D8BC] shadow-2xs text-xs font-semibold text-[#006837] transition-colors"
            title="Super Admin Account Management"
          >
            <ShieldCheck className="w-4 h-4 text-[#006837]" />
            <span>Super Admin: {superAdminCount}/2 Active</span>
          </Link>
          <div className="flex items-center gap-2 px-3.5 py-2 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs text-xs font-semibold text-[#111827]">
            <span>{formattedDate}</span>
            <Calendar className="w-4 h-4 text-[#6B7280]" />
          </div>
        </div>
      </div>

      {/* 2. Top Summary Cards (4 Cards in One Row) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* Card 1: Total Employees */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-[#006837]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">Total Employees</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalActiveUsers.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#006837] mt-1 flex items-center gap-1 truncate">
              {usersJoinedThisMonth > 0 ? (
                <span>↑ {usersJoinedThisMonth} this month</span>
              ) : (
                <span className="text-[#6B7280]">
                  {totalBranches > 0 ? `${totalBranches} Branches` : "Active staff"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Present Today */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            <CalendarCheck className="w-6 h-6 text-[#006837]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">Present Today</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalPresentToday.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#6B7280] mt-1 truncate">
              {overallPresentPct}% of total
            </div>
          </div>
        </div>

        {/* Card 3: Leave Approved Today */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-[#006837]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">Leave Approved Today</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalApprovedToday.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#6B7280] mt-1 flex items-center gap-1 truncate">
              {totalLeavesToday > 0 ? (
                <span>{totalLeavesToday} staff currently on leave</span>
              ) : leavesApprovedThisWeek > 0 ? (
                <span>{leavesApprovedThisWeek} approved this week</span>
              ) : (
                <span>0 on leave today</span>
              )}
            </div>
          </div>
        </div>

        {/* Card 4: Pending Approvals */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            <Hourglass className="w-6 h-6 text-[#006837]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">Pending Approvals</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalPendingCount.toLocaleString()}
            </div>
            <Link
              href="/leaves/approvals"
              className="text-xs font-semibold text-[#006837] hover:underline mt-1 inline-block"
            >
              View all pending
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Visualizations Row: Attendance Overview Graph & Leave Summary Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Attendance Overview (approx 60-65% width) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
          <AttendanceOverviewChart
            data={weeklyChartData}
            maxScale={totalActiveUsers}
            hasRealData={hasAttendanceData}
            totalEmployees={totalActiveUsers}
          />
        </div>

        {/* Leave Summary (approx 35-40% width) */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
          <LeaveSummaryChart
            totalLeaves={totalLeavesToday}
            breakdown={leaveBreakdown}
            hasRealData={hasLeaveData}
          />
        </div>
      </div>

      {/* 4. Today's Leave Approvals & Workflow Hub (Level 1, Level 2, Manager, HR) */}
      <TodayLeaveApprovalsCard
        metrics={approvalsMetrics}
        approvalsToday={todayApprovalItems}
      />

      {/* 5. Regional Clusters & Branch Attendance Performance Table */}
      <SuperAdminClusterTable clusters={clusterData} />

      {/* 5. Quick Payroll & Reports Ribbon */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 md:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E8F4ED] flex items-center justify-center text-[#006837] shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-[#006837]" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
              Attendance & Payroll Reports
            </h4>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              Export and analyze employee timesheets, working hours, and outdoor duty records
            </p>
          </div>
        </div>

        <Link
          href="/admin/reports"
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#006837] hover:bg-[#004D29] active:bg-[#003B1F] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0 focus:ring-2 focus:ring-[#FFD200]"
        >
          <Download className="w-3.5 h-3.5 text-[#FFD200]" />
          <span>Open Reports</span>
        </Link>
      </div>
    </div>
  );
}
