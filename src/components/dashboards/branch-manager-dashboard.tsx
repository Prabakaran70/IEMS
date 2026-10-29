import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Building2,
  Clock,
  Briefcase,
  CalendarCheck,
  AlertOctagon,
  Users,
  CheckCircle2,
  ArrowUpRight,
  ShieldAlert,
} from "lucide-react";
import { BranchFloorMatrix } from "@/components/dashboards/branch-floor-matrix";
import { UserStatus, AttendanceType, AttendanceStatus, LeaveStatus, OnDutyStatus } from "@prisma/client";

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
      <div className="bg-white border border-neutral-200 rounded-md p-8 text-center max-w-2xl mx-auto shadow-xs">
        <Building2 className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
        <h3 className="text-sm font-bold text-neutral-900 font-sans">
          No Branch Assigned
        </h3>
        <p className="text-xs text-neutral-500 font-mono mt-1">
          Your account is not linked as manager to any branch. Contact Super Admin to configure branch management.
        </p>
      </div>
    );
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayDateOnly = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // Fetch branch details, active roster, attendances today, leaves today, and OD passes
  const [
    branch,
    activeStaff,
    attendancesToday,
    leavesToday,
    onDutiesToday,
    pendingLeaves,
    pendingODs,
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
      },
      orderBy: { name: "asc" },
    }),
    prisma.attendance.findMany({
      where: {
        date: todayDateOnly,
        user: { branchId: resolvedBranchId },
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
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
          },
        },
      },
    }),
    // Pending leaves awaiting BM action
    prisma.leaveRequest.findMany({
      where: {
        currentApproverId: user.id,
        status: LeaveStatus.PENDING,
      },
      include: {
        user: {
          include: {
            designation: true,
            product: true,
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
          },
        },
      },
    }),
  ]);

  if (!branch) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-8 text-center text-xs font-mono text-neutral-500">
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
    accountedUserIds.add(att.userId);
    if (att.type === AttendanceType.ON_DUTY) {
      // Find matching OD request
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
        status: att.status,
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
  const absentCount = absentUsers.length;

  const totalPendingApprovals = pendingLeaves.length + pendingODs.length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Branch Floor View Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827]">
            Branch Overview &bull; {branch.name}
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Branch Code: {branch.code} &bull; Region: {branch.cluster?.name}
          </p>
        </div>

        {/* Quick links */}
        <div className="flex items-center gap-2">
          <Link
            href="/branch/team"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F1F3F5] text-[#374151] text-xs font-semibold rounded-lg border border-[#E5E7EB] shadow-xs transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#6B7280]" />
            <span>Team Directory</span>
          </Link>
        </div>
      </div>

      {/* 3. Pending Approvals Queue Banner (If items pending) */}
      {totalPendingApprovals > 0 ? (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#FFF1B8] flex items-center justify-center text-[#7A5C00] shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#7A5C00] uppercase tracking-wide">
                Pending Approvals ({totalPendingApprovals} Requests Awaiting Review)
              </h3>
              <p className="text-xs text-[#B45309] mt-0.5">
                {pendingLeaves.length} Leave Request{pendingLeaves.length === 1 ? "" : "s"} &bull;{" "}
                {pendingODs.length} Outdoor Duty Request{pendingODs.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pendingLeaves.length > 0 && (
              <Link
                href="/leaves/approvals"
                className="px-3 py-1.5 bg-white hover:bg-amber-50 text-[#7A5C00] text-xs font-semibold rounded-lg border border-[#FDE68A] shadow-2xs transition-colors"
              >
                Review Leaves ({pendingLeaves.length})
              </Link>
            )}
            {pendingODs.length > 0 && (
              <Link
                href="/on-duty/approvals"
                className="px-3 py-1.5 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
              >
                Review Outdoor Duty ({pendingODs.length})
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-xl px-4 py-3 shadow-xs flex items-center justify-between text-xs text-[#6B7280]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#006837]" />
            <span>All staff leaves and outdoor duty requests are up to date.</span>
          </div>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-medium">
            0 Pending
          </span>
        </div>
      )}

      {/* 1. Daily Operational Headcount Ribbon (5 metric tiles) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Total Strength */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 shadow-xs">
          <span className="text-xs font-semibold uppercase text-[#6B7280] block">
            Total Team
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#111827] tabular-nums">
              {totalStrength}
            </span>
            <span className="text-xs text-[#6B7280]">members</span>
          </div>
        </div>

        {/* Clocked In Office */}
        <div className="bg-white border border-[#A9D8BC] rounded-xl p-3.5 shadow-xs bg-[#E8F4ED]/20">
          <span className="text-xs font-semibold uppercase text-[#006837] block">
            In Office
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#006837] tabular-nums">
              {inOfficeCount}
            </span>
            <span className="text-xs text-[#006837]/80">at branch</span>
          </div>
        </div>

        {/* Outside on Field */}
        <div className="bg-white border border-[#BFDBFE] rounded-xl p-3.5 shadow-xs bg-[#EFF6FF]/20">
          <span className="text-xs font-semibold uppercase text-[#2563EB] block">
            Outdoor Duty
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#2563EB] tabular-nums">
              {outOnDutyCount}
            </span>
            <span className="text-xs text-[#2563EB]/80">in field</span>
          </div>
        </div>

        {/* On Leave */}
        <div className="bg-white border border-[#FDE68A] rounded-xl p-3.5 shadow-xs bg-[#FFFBEB]/30">
          <span className="text-xs font-semibold uppercase text-[#B45309] block">
            On Leave
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#B45309] tabular-nums">
              {onLeaveCount}
            </span>
            <span className="text-xs text-[#B45309]/80">approved</span>
          </div>
        </div>

        {/* Not Clocked In (Absent) */}
        <div className="bg-white border border-[#FECACA] rounded-xl p-3.5 shadow-xs bg-[#FEF2F2]/30 col-span-2 sm:col-span-1">
          <span className="text-xs font-semibold uppercase text-[#DC2626] block">
            Not Checked In
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-[#DC2626] tabular-nums">
              {absentCount}
            </span>
            <span className="text-xs text-[#DC2626]/80">absent today</span>
          </div>
        </div>
      </div>

      {/* 2. Branch Floor Personnel Matrix (Tabbed / 4-Column Grid) */}
      <BranchFloorMatrix
        inOffice={inOfficeUsers}
        outOnDuty={outOnDutyUsers}
        onLeave={onLeaveUsers}
        absent={absentUsers}
      />
    </div>
  );
}
