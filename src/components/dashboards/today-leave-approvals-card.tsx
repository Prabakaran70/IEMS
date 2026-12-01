"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  Hourglass,
  XCircle,
  ArrowUpRight,
  UserCheck,
  Building2,
  RefreshCw,
  Layers,
} from "lucide-react";

export interface TodayApprovalItem {
  id: string;
  leaveRequestId: string;
  employeeName: string;
  employeeId: string;
  departmentName?: string | null;
  branchName?: string | null;
  leaveType: string;
  approvalLevel: string; // "Level 1" | "Level 2" | "Manager" | "HR" | "Super Admin"
  approverName: string;
  status: string; // "APPROVED" | "REJECTED"
  approvedAt: string; // ISO string
  notes?: string | null;
}

export interface TodayApprovalsMetrics {
  totalApprovedToday: number;
  level1Count: number;
  level2Count: number;
  managerCount: number;
  hrCount: number;
  superAdminCount: number;
  pendingLeavesCount: number;
  rejectedTodayCount: number;
}

interface TodayLeaveApprovalsCardProps {
  metrics: TodayApprovalsMetrics;
  approvalsToday: TodayApprovalItem[];
}

const levelBadgeStyles: Record<string, { bg: string; text: string; border: string }> = {
  "Level 1": { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  "Level 2": { bg: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200" },
  Manager: { bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200" },
  HR: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  "Super Admin": { bg: "bg-[#E8F4ED]", text: "text-[#006837]", border: "border-[#A9D8BC]" },
};

function getLevelStyle(level: string) {
  for (const [key, val] of Object.entries(levelBadgeStyles)) {
    if (level.toLowerCase().includes(key.toLowerCase())) {
      return val;
    }
  }
  return { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-200" };
}

export function TodayLeaveApprovalsCard({
  metrics,
  approvalsToday,
}: TodayLeaveApprovalsCardProps) {
  const router = useRouter();

  // Automatic background refresh every 20 seconds and on window focus
  useEffect(() => {
    const interval = setInterval(() => {
      router.refresh();
    }, 20000);

    const onFocus = () => {
      router.refresh();
    };

    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
        .format(d)
        .toUpperCase();
    } catch {
      return "--:--";
    }
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-xs overflow-hidden">
      {/* 1. Header */}
      <div className="p-4 md:p-5 border-b border-[#F1F3F5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#1E9A5A] animate-pulse" />
            <h3 className="text-base font-bold text-[#111827]">
              Today&apos;s Leave Approvals & Workflow
            </h3>
          </div>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Real-time tracking of approvals across Level 1, Level 2, Manager, and HR authorization levels
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/leaves/approvals"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#006837] bg-[#E8F4ED] hover:bg-[#D4EBDC] rounded-lg transition-colors shrink-0"
          >
            <span>Approvals Queue</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 2. Level Metrics Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-px bg-[#F1F3F5] border-b border-[#F1F3F5]">
        {/* Approved Today */}
        <div className="bg-white p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-[#6B7280]">Total Approved</span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#006837] tabular-nums">
              {metrics.totalApprovedToday}
            </span>
            <span className="text-[10px] text-[#6B7280]">today</span>
          </div>
        </div>

        {/* Level 1 */}
        <div className="bg-white p-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">Level 1</span>
            <span className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#111827] tabular-nums">
              {metrics.level1Count}
            </span>
            <span className="text-[10px] text-[#6B7280]">approvals</span>
          </div>
        </div>

        {/* Level 2 */}
        <div className="bg-white p-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">Level 2</span>
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#111827] tabular-nums">
              {metrics.level2Count}
            </span>
            <span className="text-[10px] text-[#6B7280]">approvals</span>
          </div>
        </div>

        {/* Manager */}
        <div className="bg-white p-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">Manager</span>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#111827] tabular-nums">
              {metrics.managerCount}
            </span>
            <span className="text-[10px] text-[#6B7280]">approvals</span>
          </div>
        </div>

        {/* HR */}
        <div className="bg-white p-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">HR</span>
            <span className="w-2 h-2 rounded-full bg-purple-500" />
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#111827] tabular-nums">
              {metrics.hrCount}
            </span>
            <span className="text-[10px] text-[#6B7280]">approvals</span>
          </div>
        </div>

        {/* Super Admin */}
        <div className="bg-white p-3.5 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">Super Admin</span>
            <span className="w-2 h-2 rounded-full bg-[#1E9A5A]" />
          </div>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold text-[#111827] tabular-nums">
              {metrics.superAdminCount}
            </span>
            <span className="text-[10px] text-[#6B7280]">approvals</span>
          </div>
        </div>

        {/* Pending & Rejected */}
          <div className="bg-white p-3.5 flex flex-col col-span-2 sm:col-span-3 lg:col-span-1">
            <span className="text-[11px] font-medium text-[#6B7280]">Pending / Rejected</span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-base font-bold text-amber-600 tabular-nums">
                {metrics.pendingLeavesCount}P
              </span>
              <span className="text-xs text-[#9CA3AF]">/</span>
              <span className="text-base font-bold text-rose-600 tabular-nums">
                {metrics.rejectedTodayCount}R
              </span>
            </div>
          </div>
        </div>

        {/* 3. Real-Time Table of Today's Approvals */}
        {approvalsToday.length > 0 ? (
          <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] text-[#6B7280] font-semibold border-b border-[#E5E7EB]">
                    <th className="py-2.5 px-4">Employee</th>
                    <th className="py-2.5 px-3">Leave Type</th>
                    <th className="py-2.5 px-3">Approval Level</th>
                    <th className="py-2.5 px-3">Approver</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {approvalsToday.map((item) => {
                    const lvlStyle = getLevelStyle(item.approvalLevel);
                    return (
                      <tr key={item.id} className="hover:bg-[#F9FAFB] transition-colors">
                        {/* Employee */}
                        <td className="py-2.5 px-4 font-medium text-[#111827]">
                          <div>{item.employeeName}</div>
                          <div className="text-[11px] text-[#6B7280] font-mono">
                            {item.employeeId}
                            {item.branchName ? ` • ${item.branchName}` : ""}
                          </div>
                        </td>

                        {/* Leave Type */}
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#F3F4F6] text-[#374151]">
                            {item.leaveType}
                          </span>
                        </td>

                        {/* Approval Level */}
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${lvlStyle.bg} ${lvlStyle.text} ${lvlStyle.border}`}
                          >
                            <Layers className="w-3 h-3" />
                            {item.approvalLevel}
                          </span>
                        </td>

                        {/* Approver */}
                        <td className="py-2.5 px-3 text-[#374151]">
                          <div className="font-medium text-[#111827]">{item.approverName}</div>
                          {item.notes && (
                            <div className="text-[11px] text-[#6B7280] italic truncate max-w-xs">
                              &quot;{item.notes}&quot;
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3">
                          {item.status === "APPROVED" ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#006837] bg-[#E8F4ED] px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-[#1E9A5A]" />
                              Approved
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                              <XCircle className="w-3 h-3 text-rose-600" />
                              Rejected
                            </span>
                          )}
                        </td>

                        {/* Time */}
                        <td
                          className="py-2.5 px-4 text-right text-[#6B7280] font-mono tabular-nums"
                          suppressHydrationWarning
                        >
                          {formatTime(item.approvedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-[#6B7280]">
            <div className="w-10 h-10 rounded-full bg-[#F3F4F6] text-[#9CA3AF] flex items-center justify-center mx-auto mb-2">
              <Hourglass className="w-5 h-5" />
            </div>
            <p className="font-medium text-[#374151]">No leave approvals completed yet today.</p>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              {metrics.pendingLeavesCount > 0 ? (
                <span>
                  {metrics.pendingLeavesCount} leave request{metrics.pendingLeavesCount > 1 ? "s" : ""} awaiting review in the queue.
                </span>
              ) : (
                <span>All leave requests are up to date.</span>
              )}
            </p>
          </div>
        )}
      </div>
      );
}
