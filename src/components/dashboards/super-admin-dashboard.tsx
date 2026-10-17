import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Users,
  CheckCircle2,
  Briefcase,
  CalendarCheck,
  Building,
  GitBranch,
  ChevronRight,
  Download,
  ArrowUpRight,
  Activity,
  FileSpreadsheet,
} from "lucide-react";
import { SuperAdminClusterTable } from "@/components/dashboards/super-admin-cluster-table";
import { RoleLevel, UserStatus, AttendanceType, AttendanceStatus } from "@prisma/client";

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
  // Normalize date boundaries for today
  const now = new Date();
  const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // 1. Fetch real-time company-wide metrics
  const [
    totalActiveUsers,
    totalBranches,
    totalClusters,
    attendancesToday,
    leavesToday,
    clustersWithBranches,
    standaloneBranches,
  ] = await Promise.all([
    prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
    prisma.branch.count(),
    prisma.cluster.count(),
    prisma.attendance.findMany({
      where: { date: todayDate },
      select: {
        id: true,
        userId: true,
        type: true,
        status: true,
        user: {
          select: {
            branchId: true,
            branch: {
              select: { clusterId: true },
            },
          },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        startDate: { lte: todayDate },
        endDate: { gte: todayDate },
      },
      select: {
        id: true,
        userId: true,
        user: {
          select: {
            branchId: true,
            branch: {
              select: { clusterId: true },
            },
          },
        },
      },
    }),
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
    prisma.branch.findMany({
      where: { clusterId: null },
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
    }),
  ]);

  // Telemetry computations
  const totalPresentToday = attendancesToday.filter(
    (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE || a.status === AttendanceStatus.HALF_DAY
  ).length;

  const totalFieldToday = attendancesToday.filter(
    (a) => a.type === AttendanceType.ON_DUTY
  ).length;

  const totalLeavesToday = leavesToday.length;

  const overallPresentPct =
    totalActiveUsers > 0
      ? ((totalPresentToday / totalActiveUsers) * 100).toFixed(1)
      : "0.0";

  // Map attendances and leaves by branch for granular cluster/branch breakdown
  const branchAttendanceMap = new Map<string, { present: number; field: number }>();
  const branchLeaveMap = new Map<string, number>();

  for (const att of attendancesToday) {
    const bId = att.user?.branchId;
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
    const bId = lv.user?.branchId;
    if (bId) {
      branchLeaveMap.set(bId, (branchLeaveMap.get(bId) || 0) + 1);
    }
  }

  // Aggregate cluster rows
  const clusterData = clustersWithBranches.map((cluster) => {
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
      clusterTotalStaff > 0
        ? ((clusterPresent / clusterTotalStaff) * 100).toFixed(1)
        : "0.0";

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

  // If standalone branches exist, aggregate them into a virtual Standalone section
  if (standaloneBranches.length > 0) {
    let standaloneTotalStaff = 0;
    let standalonePresent = 0;
    let standaloneField = 0;
    let standaloneLeave = 0;

    const standaloneBranchesFormatted = standaloneBranches.map((branch) => {
      const staffCount = branch.users.length;
      standaloneTotalStaff += staffCount;

      const attInfo = branchAttendanceMap.get(branch.id) || { present: 0, field: 0 };
      const lvCount = branchLeaveMap.get(branch.id) || 0;

      standalonePresent += attInfo.present;
      standaloneField += attInfo.field;
      standaloneLeave += lvCount;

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

    const standaloneAbsent = Math.max(0, standaloneTotalStaff - standalonePresent - standaloneLeave);
    const standaloneRate =
      standaloneTotalStaff > 0
        ? ((standalonePresent / standaloneTotalStaff) * 100).toFixed(1)
        : "0.0";

    clusterData.push({
      id: "STANDALONE",
      name: "Standalone Branches",
      clusterManager: "Central Administration",
      totalBranches: standaloneBranches.length,
      totalStaff: standaloneTotalStaff,
      present: standalonePresent,
      field: standaloneField,
      onLeave: standaloneLeave,
      absent: standaloneAbsent,
      attendanceRate: standaloneRate,
      branches: standaloneBranchesFormatted,
    });
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-neutral-900 font-sans">
            Company Overview
          </h1>
          <p className="text-xs text-neutral-500 font-sans mt-0.5">
            Real-time attendance and branch operations across all company locations
          </p>
        </div>

        {/* Quick Report Navigation Button */}
        <div className="flex items-center gap-2">
          <Link
            href="/admin/reports"
            className="flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold rounded-md border border-neutral-300 shadow-xs transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-neutral-600" />
            <span>Payroll Reports</span>
            <ArrowUpRight className="w-3 h-3 text-neutral-400" />
          </Link>
        </div>
      </div>

      {/* 1. Real-Time KPI Ribbon (4 Compact Metric Widgets) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Active Headcount */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs uppercase font-semibold">Total Employees</span>
            <Users className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900">
              {totalActiveUsers}
            </span>
            <span className="text-xs text-neutral-500">active staff</span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-500">
            {totalBranches} Branches in {totalClusters} Regions
          </div>
        </div>

        {/* KPI 2: Overall Present % */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs uppercase font-semibold">Present Today</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900">
              {overallPresentPct}%
            </span>
            <span className="text-xs text-emerald-700 font-medium">
              ({totalPresentToday} checked in)
            </span>
          </div>
          <div className="mt-2 w-full bg-neutral-100 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-600 h-1.5 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, parseFloat(overallPresentPct)))}%` }}
            />
          </div>
        </div>

        {/* KPI 3: Staff Out on Field */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs uppercase font-semibold">Outdoor Duty</span>
            <Briefcase className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900">
              {totalFieldToday}
            </span>
            <span className="text-xs text-blue-700 font-medium">on client visits</span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-500">
            Field work & outdoor visits
          </div>
        </div>

        {/* KPI 4: On Approved Leave */}
        <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs uppercase font-semibold">On Leave</span>
            <CalendarCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-neutral-900">
              {totalLeavesToday}
            </span>
            <span className="text-xs text-amber-800 font-medium">employees on leave</span>
          </div>
          <div className="mt-2 text-[11px] text-neutral-500">
            Approved leaves for today
          </div>
        </div>
      </div>

      {/* 2. Cluster Performance Matrix Table (Expandable Rows) */}
      <SuperAdminClusterTable clusters={clusterData} />

      {/* 3. Quick Payroll & Reports Ribbon */}
      <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-neutral-100 flex items-center justify-center text-neutral-800 shrink-0">
            <FileSpreadsheet className="w-5 h-5 text-neutral-700" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-neutral-900 font-sans uppercase tracking-wider">
              Attendance & Payroll Reports
            </h4>
            <p className="text-[11px] text-neutral-500 font-sans">
              View and download employee timesheets, working hours, and outdoor duty records
            </p>
          </div>
        </div>

        <Link
          href="/admin/reports"
          className="flex items-center justify-center gap-2 px-4 py-2 bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold rounded-lg shadow-xs transition-colors shrink-0 font-sans focus:ring-2 focus:ring-[#F5D000]"
        >
          <Download className="w-3.5 h-3.5 text-[#F5D000]" />
          <span>Open Reports</span>
        </Link>
      </div>
    </div>
  );
}
