import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Building2,
  CalendarCheck,
  Calendar,
  Hourglass,
  Palmtree,
  Users,
  Download,
  FileSpreadsheet,
  Clock,
  CheckCircle2,
} from "lucide-react";
import {
  UserStatus,
  AttendanceType,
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
import { BranchFloorMatrix } from "@/components/dashboards/branch-floor-matrix";
import { getAttendanceStatus } from "@/lib/attendance-time";

interface BranchManagerDashboardProps {
  branchId: string | null;
  user: any;
}

export async function BranchManagerDashboard({
  branchId,
  user,
}: BranchManagerDashboardProps) {
  // Resolve branch ID (from session or managedBranch relationship)
  let resolvedBranchId = branchId;
  if (!resolvedBranchId) {
    const branchRecord = await prisma.branch.findFirst({
      where: { branchManagerId: user.id },
      select: { id: true },
    });
    resolvedBranchId = branchRecord?.id || null;
  }

  if (!resolvedBranchId) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center max-w-2xl mx-auto shadow-xs my-8">
        <Building2 className="w-10 h-10 text-[#6B7280] mx-auto mb-3" />
        <h3 className="text-sm font-bold text-[#111827]">
          No Branch Assigned
        </h3>
        <p className="text-xs text-[#6B7280] mt-1">
          Your account is not linked as manager to any branch. Contact your Super Admin to configure branch management.
        </p>
      </div>
    );
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayDateOnly = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // Calculate current week Monday to Sunday
  const d = new Date(now);
  const dayOfWeek = d.getDay(); // 0 is Sun, 1 is Mon...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayDate = new Date(d);
  mondayDate.setDate(d.getDate() + diffToMonday);
  mondayDate.setHours(0, 0, 0, 0);

  const weekDays: { day: string; date: Date; dateLabel: string }[] = [];
  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  for (let i = 0; i < 7; i++) {
    const cur = new Date(mondayDate);
    cur.setDate(mondayDate.getDate() + i);
    weekDays.push({
      day: dayNames[i],
      date: cur,
      dateLabel: cur.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    });
  }

  const weekStart = weekDays[0].date;
  const weekEnd = new Date(weekDays[6].date);
  weekEnd.setHours(23, 59, 59, 999);

  // Month boundary for new joiners calculation
  const startOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));

  // Fetch branch details, active roster, attendances today, leaves today, and OD passes
  // Query batching to keep database connections low and avoid pool exhaustion
  // Batch 1: Branch info, active staff, new joiners (3 queries)
  const [
    branch,
    activeStaff,
    usersJoinedThisMonth,
  ] = await Promise.all([
    prisma.branch.findUnique({
      where: { id: resolvedBranchId },
      include: {
        cluster: true,
        branchManager: true,
      },
    }),
    prisma.user.findMany({
      where: {
        branchId: resolvedBranchId,
        status: UserStatus.ACTIVE,
      },
      include: {
        designation: true,
        product: true,
        branch: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.count({
      where: {
        branchId: resolvedBranchId,
        status: UserStatus.ACTIVE,
        createdAt: { gte: startOfMonth },
      },
    }),
  ]);

  // Batch 2: Today's attendance, leaves, outdoor duties & approvals (5 queries)
  const [
    attendancesToday,
    leavesToday,
    onDutiesToday,
    pendingLeaves,
    pendingODs,
  ] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        date: todayDateOnly,
        user: { branchId: resolvedBranchId },
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
            branch: true,
          },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { lte: todayDateOnly },
        endDate: { gte: todayDateOnly },
        user: { branchId: resolvedBranchId },
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
            branch: true,
          },
        },
      },
    }),
    prisma.onDutyRequest.findMany({
      where: {
        branchId: resolvedBranchId,
        status: { in: [OnDutyStatus.APPROVED, OnDutyStatus.COMPLETED] },
        OR: [
          { dutyDate: todayDateOnly },
          { createdAt: { gte: todayStart } },
        ],
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
            branch: true,
          },
        },
      },
    }),
    // Pending leaves awaiting BM action or from this branch
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.PENDING,
        OR: [
          { currentApproverId: user.id },
          { user: { branchId: resolvedBranchId } },
        ],
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
            branch: true,
          },
        },
      },
    }),
    // Pending ODs for this branch awaiting BM action
    prisma.onDutyRequest.findMany({
      where: {
        branchId: resolvedBranchId,
        status: OnDutyStatus.PENDING,
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
            branch: true,
          },
        },
      },
    }),
  ]);

  // Batch 3: Weekly trends (3 queries)
  const [
    leavesApprovedThisWeek,
    weeklyAttendances,
    weeklyApprovedLeaves,
  ] = await Promise.all([
    // Approved leaves this week in this branch
    prisma.leaveRequest.count({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { gte: weekStart, lte: weekEnd },
        user: { branchId: resolvedBranchId },
      },
    }),
    // Weekly attendances for this branch
    prisma.attendance.findMany({
      where: {
        date: { gte: weekStart, lte: weekEnd },
        user: { branchId: resolvedBranchId },
      },
      select: {
        id: true,
        date: true,
        punchInTime: true,
        status: true,
        type: true,
      },
    }),
    // Weekly approved leaves for this branch
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveStatus.APPROVED,
        startDate: { lte: weekEnd },
        endDate: { gte: weekStart },
        user: { branchId: resolvedBranchId },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
      },
    }),
  ]);

  if (!branch) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-xs text-[#6B7280]">
        Branch record not found.
      </div>
    );
  }

  // Segment staff into the 4 operational floor categories:
  // 1. In Office: Attendance record today where type === REGULAR
  // 2. Out on Duty: Attendance record today where type === ON_DUTY OR approved active OnDutyRequest
  // 3. On Leave: Approved LeaveRequest covering today
  // 4. Absent / Unaccounted: Remaining active staff who have not punched in

  const inOfficeUsers: any[] = [];
  const outOnDutyUsers: any[] = [];
  const onLeaveUsers: any[] = [];
  const absentUsers: any[] = [];

  const accountedUserIds = new Set<string>();

  // Process attendances
  for (const att of attendancesToday) {
    if (accountedUserIds.has(att.userId)) continue;
    accountedUserIds.add(att.userId);
    if (att.type === AttendanceType.ON_DUTY) {
      const od = onDutiesToday.find((o) => o.userId === att.userId);
      outOnDutyUsers.push({
        user: att.user,
        punchInTime: att.punchInTime,
        punchInAddress: att.punchInAddress,
        punchInSelfieUrl: att.punchInSelfieUrl,
        destination: od?.destination || "Field Assignment",
        departureTime: od?.createdAt || att.punchInTime,
        expectedReturnTime: od?.expectedReturnTime || null,
        purpose: od?.purpose || "Client Field Visit",
      });
    } else {
      inOfficeUsers.push({
        user: att.user,
        punchInTime: att.punchInTime,
        punchInAddress: att.punchInAddress,
        punchInSelfieUrl: att.punchInSelfieUrl,
        punchOutTime: att.punchOutTime,
        status: getAttendanceStatus(att.punchInTime, att.status),
      });
    }
  }

  // Also include staff with approved OD today even if not yet punched out
  for (const od of onDutiesToday) {
    if (!accountedUserIds.has(od.userId)) {
      accountedUserIds.add(od.userId);
      outOnDutyUsers.push({
        user: od.user,
        punchInTime: null,
        punchInAddress: null,
        punchInSelfieUrl: null,
        destination: od.destination,
        departureTime: od.createdAt,
        expectedReturnTime: od.expectedReturnTime,
        purpose: od.purpose,
      });
    }
  }

  // Process approved leaves
  for (const lv of leavesToday) {
    if (!accountedUserIds.has(lv.userId)) {
      accountedUserIds.add(lv.userId);
      onLeaveUsers.push({
        user: lv.user,
        leaveType: lv.leaveType,
        reason: lv.reason,
        startDate: lv.startDate,
        endDate: lv.endDate,
      });
    }
  }

  // Remaining active staff are Absent / Unaccounted
  for (const staff of activeStaff) {
    if (!accountedUserIds.has(staff.id)) {
      absentUsers.push({
        user: staff,
      });
    }
  }

  const totalStrength = activeStaff.length;
  const inOfficeCount = inOfficeUsers.length;
  const outOnDutyCount = outOnDutyUsers.length;
  const onLeaveCount = onLeaveUsers.length;
  const totalPresentToday = inOfficeCount + outOnDutyCount;
  const totalPendingApprovals = pendingLeaves.length + pendingODs.length;

  const overallPresentPct =
    totalStrength > 0
      ? ((totalPresentToday / totalStrength) * 100).toFixed(1)
      : "0.0";

  // Formatted display date for top-right pill (e.g., "29 Oct 2026, Thursday")
  const formattedDate = now.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    weekday: "long",
  });

  // Build daily data for Attendance Overview Chart for this Branch
  const hasAttendanceData = weeklyAttendances.length > 0;
  const weeklyChartData: AttendanceDayData[] = weekDays.map(({ day, date, dateLabel }) => {
    const dayStr = date.toISOString().split("T")[0];

    const dayAtts = weeklyAttendances.filter((a) => {
      const attStr = new Date(a.date).toISOString().split("T")[0];
      return attStr === dayStr;
    });

    const present = dayAtts.filter(
      (a) => getAttendanceStatus(a.punchInTime, a.status) !== "ABSENT"
    ).length;

    const onLeave = weeklyApprovedLeaves.filter((l) => {
      const startStr = new Date(l.startDate).toISOString().split("T")[0];
      const endStr = new Date(l.endDate).toISOString().split("T")[0];
      return dayStr >= startStr && dayStr <= endStr;
    }).length;

    const isPastOrToday = date <= now;
    const absent =
      isPastOrToday && totalStrength > 0 && dayAtts.length > 0
        ? Math.max(0, totalStrength - present - onLeave)
        : 0;

    return {
      day,
      dateLabel,
      present,
      absent,
      onLeave,
    };
  });

  // Calculate breakdown for Leave Summary Chart for this Branch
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Area with Greeting & Live Date Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#111827]">
            Welcome back, {user.name || "Branch Manager"}! 👋
          </h1>
          <p className="text-xs md:text-sm text-[#6B7280] mt-1">
            Branch Overview &bull; <span className="font-semibold text-[#111827]">{branch.name}</span> ({branch.code}) &bull; Region: {branch.cluster?.name || "Corporate Central"}
          </p>
        </div>

        {/* Live Date Pill & Quick Action Links */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/branch/team"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-700 text-xs font-semibold rounded-xl border border-[#E5E7EB] shadow-2xs transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#6B7280]" />
            <span>Team Directory</span>
          </Link>

          <div className="flex items-center gap-2 px-3.5 py-2 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs text-xs font-semibold text-[#111827]">
            <span>{formattedDate}</span>
            <Calendar className="w-4 h-4 text-[#6B7280]" />
          </div>
        </div>
      </div>

      {/* 2. Top Summary Cards (4 Cards in One Row) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {/* Card 1: Total Employees in Branch */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6 text-[#006837]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">Branch Team</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {totalStrength.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-[#006837] mt-1 flex items-center gap-1 truncate">
              {usersJoinedThisMonth > 0 ? (
                <span>↑ {usersJoinedThisMonth} this month</span>
              ) : (
                <span className="text-[#6B7280]">Branch Code: {branch.code}</span>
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
              {overallPresentPct}% of branch team ({inOfficeCount} office, {outOnDutyCount} field)
            </div>
          </div>
        </div>

        {/* Card 3: On Leave */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#FFF1B8] text-accent-800 flex items-center justify-center shrink-0">
            <Palmtree className="w-6 h-6 text-accent-800" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-[#6B7280] block">On Leave</span>
            <div className="text-2xl md:text-3xl font-bold tracking-tight text-[#111827] tabular-nums mt-0.5">
              {onLeaveCount.toLocaleString()}
            </div>
            <div className="text-xs font-medium text-accent-800 mt-1 flex items-center gap-1 truncate">
              {leavesApprovedThisWeek > 0 ? (
                <span>↑ {leavesApprovedThisWeek} this week</span>
              ) : (
                <span className="text-[#6B7280]">0 on leave today</span>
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
              {totalPendingApprovals.toLocaleString()}
            </div>
            <Link
              href="/branch/approvals"
              className="text-xs font-semibold text-[#006837] hover:underline mt-1 inline-block"
            >
              Review pending
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Pending Approvals Queue Banner (If items pending) */}
      {totalPendingApprovals > 0 ? (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 md:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1B8] flex items-center justify-center text-accent-800 shrink-0">
              <Clock className="w-5 h-5 text-accent-800" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-accent-800 uppercase tracking-wider">
                Pending Approvals ({totalPendingApprovals} Requests Awaiting Review)
              </h3>
              <p className="text-xs text-[#B45309] mt-0.5">
                {pendingLeaves.length} Leave Request{pendingLeaves.length === 1 ? "" : "s"} &bull;{" "}
                {pendingODs.length} Outdoor Duty Request{pendingODs.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {pendingLeaves.length > 0 && (
                <Link
                  href="/leaves/approvals"
                  className="px-3.5 py-2 bg-white hover:bg-amber-50 text-accent-800 text-xs font-semibold rounded-xl border border-[#FDE68A] shadow-2xs transition-colors"
                >
                  Review Leaves ({pendingLeaves.length})
                </Link>
              )}
              {pendingODs.length > 0 && (
                <Link
                  href="/on-duty/approvals"
                  className="px-3.5 py-2 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
                >
                  Review Outdoor Duty ({pendingODs.length})
                </Link>
              )}
            </div>
          </div>
          ) : (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl px-4 sm:px-5 py-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6B7280]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#006837]" />
                <span>All branch staff leaves and outdoor duty requests are up to date.</span>
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] border border-primary-200 font-semibold">
                0 Pending
              </span>
            </div>
      )}

            {/* 4. Visualizations Row: Attendance Overview Graph & Leave Summary Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Attendance Overview (approx 60-65% width) */}
              <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
                <AttendanceOverviewChart
                  data={weeklyChartData}
                  maxScale={totalStrength}
                  hasRealData={hasAttendanceData}
                  totalEmployees={totalStrength}
                />
              </div>

              {/* Leave Summary (approx 35-40% width) */}
              <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
                <LeaveSummaryChart
                  totalLeaves={onLeaveCount}
                  breakdown={leaveBreakdown}
                  hasRealData={hasLeaveData}
                />
              </div>
            </div>

            {/* 5. Branch Floor Personnel Matrix (Tabbed / 4-Column Grid) */}
            <BranchFloorMatrix
              inOffice={inOfficeUsers}
              outOnDuty={outOnDutyUsers}
              onLeave={onLeaveUsers}
              absent={absentUsers}
              title={`Today's Branch Team Attendance • ${branch.name}`}
              subtitle="Live overview of branch employee presence, field visits, and leave records"
              badgeLabel="At Branch"
            />

            {/* 6. Quick Branch Reports Ribbon */}
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 md:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F4ED] flex items-center justify-center text-[#006837] shrink-0">
                  <FileSpreadsheet className="w-5 h-5 text-[#006837]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                    Branch Attendance & Payroll Reports
                  </h4>
                  <p className="text-[11px] text-[#6B7280] mt-0.5">
                    Export and analyze employee timesheets, daily attendance logs, and outdoor duty records
                  </p>
                </div>
              </div>

              <Link
                href="/admin/reports"
                className="flex items-center justify-center gap-2 px-4 py-2 bg-[#006837] hover:bg-[#004D29] active:bg-[#003B1F] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors shrink-0 focus:ring-2 focus:ring-[#FFD200]"
              >
                <Download className="w-3.5 h-3.5 text-[#FFD200]" />
                <span>Open Reports</span>
              </Link>
            </div>
          </div>
          );
}
