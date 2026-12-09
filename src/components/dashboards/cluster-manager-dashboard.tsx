import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  Building,
  GitBranch,
  Users,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  CalendarCheck,
  TrendingUp,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { ClusterApprovalsStrip } from "@/components/dashboards/cluster-approvals-strip";
import { UserStatus, AttendanceStatus, AttendanceType, LeaveStatus, OnDutyStatus } from "@prisma/client";

interface ClusterManagerDashboardProps {
  clusterId: string | null;
  user: any;
}

export async function ClusterManagerDashboard({
  clusterId,
  user,
}: ClusterManagerDashboardProps) {
  // If clusterId is not in session, find by clusterManagerId
  let resolvedClusterId = clusterId;
  if (!resolvedClusterId) {
    const clusterRecord = await prisma.cluster.findFirst({
      where: { clusterManagerId: user.id },
      select: { id: true },
    });
    resolvedClusterId = clusterRecord?.id || null;
  }

  if (!resolvedClusterId) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-8 text-center max-w-2xl mx-auto shadow-xs">
        <GitBranch className="w-10 h-10 text-neutral-400 mx-auto mb-3" />
        <h3 className="text-sm font-bold text-neutral-900 font-sans">
          No Cluster Assignment Found
        </h3>
        <p className="text-xs text-neutral-500 font-mono mt-1">
          Your user profile is not linked as head of any regional cluster. Contact Super Admin to configure branch cluster mapping.
        </p>
      </div>
    );
  }

  const now = new Date();
  const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // Fetch cluster details with branches, branch managers, and staff
  const cluster = await prisma.cluster.findUnique({
    where: { id: resolvedClusterId },
    include: {
      clusterManager: true,
      branches: {
        include: {
          branchManager: true,
          users: {
            where: { status: UserStatus.ACTIVE },
            include: {
              designation: true,
              product: true,
            },
          },
        },
        orderBy: { name: "asc" },
      },
    },
  });

  if (!cluster) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-8 text-center text-xs font-mono text-neutral-500">
        Region or cluster not found.
      </div>
    );
  }

  // Collect branch IDs in this cluster
  const branchIds = cluster.branches.map((b) => b.id);
  const bmIds = cluster.branches
    .map((b) => b.branchManagerId)
    .filter((id): id is string => Boolean(id));

  // Query attendances today across all branches in this cluster
  const [attendancesToday, leavesToday, pendingLeaves, pendingODs, products] =
    await Promise.all([
      prisma.attendance.findMany({
        where: {
          date: todayDate,
          user: { branchId: { in: branchIds } },
        },
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              branchId: true,
              productId: true,
            },
          },
        },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: LeaveStatus.APPROVED,
          startDate: { lte: todayDate },
          endDate: { gte: todayDate },
          user: { branchId: { in: branchIds } },
        },
        select: {
          id: true,
          userId: true,
          user: { select: { branchId: true, productId: true } },
        },
      }),
      // Pending leaves assigned to this Cluster Manager
      prisma.leaveRequest.findMany({
        where: {
          currentApproverId: user.id,
          status: LeaveStatus.PENDING,
        },
        include: {
          user: {
            include: {
              designation: true,
              branch: true,
              product: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      // Pending ODs from Branch Managers in this cluster
      prisma.onDutyRequest.findMany({
        where: {
          branchId: { in: branchIds },
          status: OnDutyStatus.PENDING,
          userId: { in: bmIds.length > 0 ? bmIds : ["none"] },
        },
        include: {
          user: {
            include: {
              designation: true,
              branch: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.findMany({ orderBy: { name: "asc" } }),
    ]);

  const latestAttendanceByUser = new Map<string, (typeof attendancesToday)[number]>();
  for (const attendance of attendancesToday) {
    if (!latestAttendanceByUser.has(attendance.userId)) {
      latestAttendanceByUser.set(attendance.userId, attendance);
    }
  }
  const currentAttendances = Array.from(latestAttendanceByUser.values());

  // Aggregate branch stats
  const branchStats = cluster.branches.map((branch) => {
    const totalStaff = branch.users.length;
    const branchAtt = currentAttendances.filter((a) => a.user?.branchId === branch.id);
    const inOffice = branchAtt.filter((a) => a.type === AttendanceType.REGULAR).length;
    const fieldOD = branchAtt.filter((a) => a.type === AttendanceType.ON_DUTY).length;
    const presentTotal = inOffice + fieldOD;

    const onLeave = leavesToday.filter((lv) => lv.user?.branchId === branch.id).length;
    const absent = Math.max(0, totalStaff - presentTotal - onLeave);
    const rate = totalStaff > 0 ? Math.round((presentTotal / totalStaff) * 100) : 0;
    const isLowAttendance = rate < 80;

    return {
      id: branch.id,
      name: branch.name,
      code: branch.code,
      bmName: branch.branchManager?.name || "Unassigned",
      bmPhone: branch.branchManager?.phone,
      totalStaff,
      inOffice,
      fieldOD,
      onLeave,
      absent,
      presentTotal,
      attendanceRate: rate,
      isLowAttendance,
    };
  });

  // Product Health Check across cluster
  const productStats = products.map((product) => {
    const productStaff = cluster.branches.flatMap((b) =>
      b.users.filter((u) => u.productId === product.id)
    );
    const totalProductStaff = productStaff.length;

    const presentProductStaff = currentAttendances.filter(
      (a) => a.user?.productId === product.id
    ).length;

    const rate =
      totalProductStaff > 0
        ? Math.round((presentProductStaff / totalProductStaff) * 100)
        : 100;

    return {
      id: product.id,
      name: product.name,
      totalStaff: totalProductStaff,
      presentStaff: presentProductStaff,
      rate,
    };
  });

  // Cluster-wide summary counts
  const totalClusterStaff = branchStats.reduce((sum, b) => sum + b.totalStaff, 0);
  const totalClusterPresent = branchStats.reduce((sum, b) => sum + b.presentTotal, 0);
  const overallClusterRate =
    totalClusterStaff > 0
      ? Math.round((totalClusterPresent / totalClusterStaff) * 100)
      : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cluster Manager Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827]">
            Region Overview &bull; {cluster.name}
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {cluster.branches.length} branches &bull; {totalClusterStaff} team members &bull; {overallClusterRate}% attendance today
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/cluster/compliance"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#F1F3F5] text-[#374151] text-xs font-semibold rounded-lg border border-[#E5E7EB] shadow-xs transition-colors"
          >
            <span>Branch Compliance</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#6B7280]" />
          </Link>
        </div>
      </div>

      {/* 2. Branch Manager Approvals Strip (Pending items) */}
      <ClusterApprovalsStrip
        pendingLeaves={pendingLeaves}
        pendingODs={pendingODs}
        currentUserId={user.id}
      />

      {/* 1. Branch Comparison Cards Grid */}
      <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#111827]">
              <Building className="w-4 h-4 text-[#006837]" />
              <span>Branches in Your Region ({branchStats.length})</span>
            </div>
            <span className="text-xs text-[#6B7280]">
              Alert shown when branch attendance is below 80%
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {branchStats.map((branch) => (
              <div
                key={branch.id}
                className={`rounded-xl p-4 border transition-shadow shadow-xs flex flex-col justify-between ${branch.isLowAttendance
                    ? "border-amber-300 bg-amber-50/20"
                    : "border-[#E5E7EB] bg-white"
                  }`}
              >
                <div>
                  {/* Branch Header */}
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <div>
                      <h3 className="text-sm font-bold text-[#111827]">
                        {branch.name}
                      </h3>
                      <p className="text-xs text-[#6B7280] mt-0.5">
                        Manager: <strong className="text-[#374151]">{branch.bmName}</strong> &bull; {branch.code}
                      </p>
                    </div>
                    {branch.isLowAttendance && (
                      <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] shrink-0">
                        <AlertTriangle className="w-3 h-3 text-[#F59E0B]" />
                        &lt;80% Rate
                      </span>
                    )}
                  </div>

                  {/* Headcount Progress Bar */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#6B7280] font-medium">Attendance Rate</span>
                      <span className="font-bold text-[#111827] tabular-nums">
                        {branch.presentTotal} / {branch.totalStaff} Present ({branch.attendanceRate}%)
                      </span>
                    </div>
                    <div className="w-full bg-[#E5E7EB] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full ${branch.isLowAttendance ? "bg-[#F59E0B]" : "bg-[#006837]"
                          }`}
                        style={{ width: `${Math.min(100, Math.max(0, branch.attendanceRate))}%` }}
                      />
                    </div>
                  </div>

                  {/* Mini Distribution Badges */}
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
                      <div className="p-1.5 rounded-lg bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837]">
                        <span className="block font-bold text-xs tabular-nums">{branch.inOffice}</span>
                        <span className="block text-[10px] font-medium">In Office</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
                        <span className="block font-bold text-xs tabular-nums">{branch.fieldOD}</span>
                        <span className="block text-[10px] font-medium">Outdoor</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]">
                        <span className="block font-bold text-xs tabular-nums">{branch.onLeave}</span>
                        <span className="block text-[10px] font-medium">On Leave</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]">
                        <span className="block font-bold text-xs tabular-nums">{branch.absent}</span>
                        <span className="block text-[10px] font-medium">Absent</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Link */}
                  <div className="mt-4 pt-2.5 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
                    <span>Team: {branch.totalStaff} Members</span>
                    <Link
                      href={`/admin/branches`}
                      className="text-[#006837] hover:text-[#004D29] font-semibold flex items-center gap-0.5"
                    >
                      <span>Branch Details</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
          ))}
              </div>
      </div>

          {/* 3. Product Health Check across Cluster */}
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 sm:p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 mb-4 border-b border-[#E5E7EB]">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#006837]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                      Attendance by Product Team
                    </h3>
                  </div>
                  <span className="text-xs text-[#6B7280]">
                    Staff presence across financial products
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {productStats.map((prod) => (
                    <div key={prod.id} className="p-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA]/60">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-[#111827]">
                          {prod.name}
                        </span>
                        <span
                          className={`text-xs font-bold tabular-nums ${prod.rate >= 80 ? "text-[#006837]" : "text-[#B45309]"
                            }`}
                        >
                          {prod.rate}%
                        </span>
                      </div>
                      <p className="text-[10px] text-[#6B7280] mb-2">
                        {prod.presentStaff} of {prod.totalStaff} officers deployed
                      </p>
                      <div className="w-full bg-[#E5E7EB] rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${prod.rate >= 80 ? "bg-[#006837]" : "bg-[#F59E0B]"
                            }`}
                          style={{ width: `${Math.min(100, Math.max(0, prod.rate))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            );
}
