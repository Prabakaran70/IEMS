"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LeaveStatus, LeaveType, RoleLevel } from "@prisma/client";
import {
  CalendarCheck,
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  UserCheck,
  Building2,
  Briefcase,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  CheckSquare,
} from "lucide-react";
import Link from "next/link";
import { SlideOver } from "@/components/ui/slide-over";
import { applyLeaveAction, cancelLeaveAction } from "@/actions/leaves";
import { ApproverPreviewInfo } from "@/lib/leave-routing";
import { DynamicLeaveBalance } from "@/lib/leave-settings";

export interface PersonalLeaveRecord {
  id: string;
  leaveType: LeaveType;
  startDate: Date | string;
  endDate: Date | string;
  reason: string;
  status: LeaveStatus;
  createdAt: Date | string;
  currentApprover: {
    id: string;
    name: string;
    employeeId: string;
  };
  actionTakenBy?: {
    id: string;
    name: string;
  } | null;
}

export interface LeaveBalances {
  casual: { total: number; used: number; remaining: number };
  sick: { total: number; used: number; remaining: number };
  earned: { total: number; used: number; remaining: number };
  shortPermission: { total: number; used: number; remaining: number };
}

interface LeavesClientProps {
  user: {
    id: string;
    name: string;
    employeeId: string;
    roleLevel: RoleLevel;
  };
  balances: LeaveBalances;
  dynamicLeaveTypes?: DynamicLeaveBalance[];
  approverPreview: ApproverPreviewInfo;
  leaveHistory: PersonalLeaveRecord[];
  pendingApprovalsCount?: number;
}

const leaveTypeBadges: Record<string, string> = {
  [LeaveType.CASUAL]: "bg-blue-50 text-blue-700 border-blue-200",
  [LeaveType.SICK]: "bg-rose-50 text-rose-700 border-rose-200",
  [LeaveType.EARNED]: "bg-emerald-50 text-emerald-700 border-emerald-200",
  [LeaveType.SHORT_PERMISSION]: "bg-purple-50 text-purple-700 border-purple-200",
  MATERNITY: "bg-pink-50 text-pink-700 border-pink-200",
  PATERNITY: "bg-indigo-50 text-indigo-700 border-indigo-200",
  COMPENSATORY: "bg-teal-50 text-teal-700 border-teal-200",
  BEREAVEMENT: "bg-stone-50 text-stone-700 border-stone-200",
  UNPAID: "bg-neutral-100 text-neutral-700 border-neutral-300",
  SPECIAL: "bg-amber-50 text-amber-700 border-amber-200",
};

const statusBadgeStyles: Record<LeaveStatus, string> = {
  [LeaveStatus.PENDING]: "bg-amber-50 text-amber-700 border-amber-200",
  [LeaveStatus.APPROVED]: "bg-emerald-50 text-emerald-800 border-emerald-200",
  [LeaveStatus.REJECTED]: "bg-rose-50 text-rose-700 border-rose-200",
  [LeaveStatus.CANCELLED]: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

export function LeavesClient({
  user,
  balances,
  dynamicLeaveTypes,
  approverPreview,
  leaveHistory,
  pendingApprovalsCount = 0,
}: LeavesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const activeLeaveTypes =
    dynamicLeaveTypes && dynamicLeaveTypes.length > 0
      ? dynamicLeaveTypes.filter((d) => d.isActive)
      : [
          {
            id: "casual",
            code: LeaveType.CASUAL,
            name: "Casual Leave (CL)",
            total: balances.casual.total,
            used: balances.casual.used,
            remaining: balances.casual.remaining,
            period: "YEARLY",
            color: "blue",
            description: "Available days",
            isActive: true,
          },
          {
            id: "sick",
            code: LeaveType.SICK,
            name: "Sick Leave (SL)",
            total: balances.sick.total,
            used: balances.sick.used,
            remaining: balances.sick.remaining,
            period: "YEARLY",
            color: "rose",
            description: "Available days",
            isActive: true,
          },
          {
            id: "earned",
            code: LeaveType.EARNED,
            name: "Earned Leave (EL)",
            total: balances.earned.total,
            used: balances.earned.used,
            remaining: balances.earned.remaining,
            period: "YEARLY",
            color: "emerald",
            description: "Accrued balance",
            isActive: true,
          },
          {
            id: "short_permission",
            code: LeaveType.SHORT_PERMISSION,
            name: "Short Permission",
            total: balances.shortPermission.total,
            used: balances.shortPermission.used,
            remaining: balances.shortPermission.remaining,
            period: "MONTHLY",
            color: "purple",
            description: "Monthly allowance",
            isActive: true,
          },
        ];

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Form State
  const [form, setForm] = useState<{
    leaveType: LeaveType;
    startDate: string;
    endDate: string;
    reason: string;
  }>({
    leaveType: LeaveType.CASUAL,
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    reason: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const formatDate = (val: Date | string) => {
    const d = new Date(val);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const calculateDays = (start: string, end: string) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    if (isNaN(s) || isNaN(e) || e < s) return 0;
    const days = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, days);
  };

  const currentSelectionDays = calculateDays(form.startDate, form.endDate);

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setNotification(null);

    startTransition(async () => {
      const res = await applyLeaveAction(form);
      if (res.success) {
        setIsApplyModalOpen(false);
        setNotification({
          type: "success",
          message: `Leave application submitted successfully. Routed to ${approverPreview.approverName} for authorization.`,
        });
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) setNotification({ type: "error", message: res.error });
      }
    });
  };

  const handleCancelLeave = (leaveId: string) => {
    setNotification(null);
    startTransition(async () => {
      const res = await cancelLeaveAction(leaveId);
      if (res.success) {
        setNotification({
          type: "success",
          message: "Leave application cancelled and withdrawn successfully.",
        });
        router.refresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to cancel leave request.",
        });
      }
    });
  };

  const isManagerOrAdmin =
    user.roleLevel === RoleLevel.BRANCH_MANAGER ||
    user.roleLevel === RoleLevel.CLUSTER_MANAGER ||
    user.roleLevel === RoleLevel.SUPER_ADMIN;

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Leave Requests & Absence Management
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Dynamic hierarchical routing &bull; Automated manager absence escalation &bull; Product capacity safeguards
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isManagerOrAdmin && (
            <Link
              href="/leaves/approvals"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-neutral-600" />
              <span>Leave Approvals Queue</span>
              {pendingApprovalsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-mono text-[10px]">
                  {pendingApprovalsCount}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setFieldErrors({});
              setIsApplyModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#F5D000]"
          >
            <Plus className="w-3.5 h-3.5" />
            Apply Leave
          </button>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div
          className={`p-3 rounded-md text-xs font-mono border flex items-center justify-between ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-neutral-400 hover:text-neutral-700 font-bold px-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* 1. LEAVE BALANCE CARDS (TOP STRIP) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {activeLeaveTypes.map((item) => {
          const colorStyles: Record<string, { bg: string; text: string; border: string }> = {
            blue: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
            rose: { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
            emerald: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
            purple: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
            amber: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
            pink: { bg: "bg-pink-50", text: "text-pink-700", border: "border-pink-200" },
            cyan: { bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200" },
          };
          const style = colorStyles[item.color || "blue"] || colorStyles.blue;

          return (
            <div
              key={item.code}
              className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1 hover:border-neutral-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[10px] font-mono uppercase text-neutral-500 font-bold truncate max-w-[130px]"
                  title={item.name}
                >
                  {item.name}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${style.bg} ${style.text} ${style.border}`}
                >
                  {item.used} used
                </span>
              </div>
              <div className="text-2xl font-bold font-mono text-neutral-900">
                {item.remaining}
                <span className="text-xs text-neutral-400 font-normal ml-1">
                  / {item.total}
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 font-mono">
                {item.period === "MONTHLY" ? "Monthly allowance" : "Available days"}
              </p>
            </div>
          );
        })}
      </div>

      {/* Dynamic Approver Routing Hint Strip */}
      <div className="bg-white border border-neutral-200 rounded-md p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-neutral-600 shrink-0" />
          <span className="text-neutral-500">Designated Hierarchy Approver:</span>
          <span className="font-bold text-neutral-900">
            {approverPreview.approverRole}: {approverPreview.approverName}
          </span>
        </div>

        {approverPreview.isEscalated && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            {approverPreview.escalationReason || "Manager absent: Escalate to Cluster Manager"}
          </span>
        )}
      </div>

      {/* 2. PERSONAL LEAVE HISTORY TABLE */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-neutral-600" />
            <h2 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight">
              Personal Leave Applications ({leaveHistory.length})
            </h2>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">
            Pending requests can be withdrawn
          </span>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 font-medium">Date Range</th>
                  <th className="px-4 py-2 font-medium text-center">Days</th>
                  <th className="px-4 py-2 font-medium">Reason</th>
                  <th className="px-4 py-2 font-medium">Assigned Approver</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {leaveHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-xs text-neutral-500 font-mono"
                    >
                      No historical leave applications found.
                    </td>
                  </tr>
                ) : (
                  leaveHistory.map((item) => {
                    const days = calculateDays(
                      new Date(item.startDate).toISOString(),
                      new Date(item.endDate).toISOString()
                    );
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-neutral-50/80 transition-colors h-9"
                      >
                        <td className="px-4 py-1.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border font-mono ${
                              leaveTypeBadges[item.leaveType]
                            }`}
                          >
                            {item.leaveType}
                          </span>
                        </td>
                        <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                          {formatDate(item.startDate)} &ndash; {formatDate(item.endDate)}
                        </td>
                        <td className="px-4 py-1.5 text-center font-mono text-[11px] text-neutral-700 whitespace-nowrap">
                          <span className="px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200">
                            {days} {days === 1 ? "day" : "days"}
                          </span>
                        </td>
                        <td className="px-4 py-1.5 text-neutral-700 max-w-xs truncate" title={item.reason}>
                          {item.reason}
                        </td>
                        <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                          {item.currentApprover.name}
                        </td>
                        <td className="px-4 py-1.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                              statusBadgeStyles[item.status]
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-1.5 text-right whitespace-nowrap">
                          {item.status === LeaveStatus.PENDING ? (
                            <button
                              type="button"
                              onClick={() => handleCancelLeave(item.id)}
                              disabled={isPending}
                              className="text-[11px] font-mono text-rose-600 hover:text-rose-800 font-semibold px-2 py-0.5 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 transition-colors disabled:opacity-50"
                            >
                              Withdraw
                            </button>
                          ) : (
                            <span className="text-neutral-400 font-mono text-[11px]">&mdash;</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
            <span>Quota Cycle: Calendar Year &bull; Statutory Graded Balances</span>
            <span>Multi-tier Escrow Protected</span>
          </div>
        </div>
      </div>

      {/* SLIDE-OVER: APPLY LEAVE */}
      <SlideOver
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        title="Apply for Leave / Absence"
        description="Formal leave application with dynamic manager routing and quota verification"
        width="max-w-xl"
      >
        <form onSubmit={handleApplySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Leave Category <span className="text-red-500">*</span>
            </label>
            <select
              value={form.leaveType}
              onChange={(e) =>
                setForm({ ...form, leaveType: e.target.value as LeaveType })
              }
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            >
              {activeLeaveTypes.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} &bull; {item.remaining}{" "}
                  {item.period === "MONTHLY"
                    ? "remaining this month"
                    : "days remaining"}{" "}
                  (out of {item.total})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
              {fieldErrors.startDate && (
                <p className="text-[11px] text-red-600 mt-1 font-mono">
                  {fieldErrors.startDate}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
              {fieldErrors.endDate && (
                <p className="text-[11px] text-red-600 mt-1 font-mono">
                  {fieldErrors.endDate}
                </p>
              )}
            </div>
          </div>

          <div className="px-3 py-2 rounded bg-neutral-50 border border-neutral-200 text-xs font-mono flex items-center justify-between">
            <span className="text-neutral-500">Requested Leave Duration:</span>
            <span className="font-bold text-neutral-900">
              {currentSelectionDays} {currentSelectionDays === 1 ? "Day" : "Days"}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Reason for Absence <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="State clear purpose or reason for absence..."
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {fieldErrors.reason && (
              <p className="text-[11px] text-red-600 mt-1 font-mono">
                {fieldErrors.reason}
              </p>
            )}
          </div>

          {/* Dynamic Approver Routing Information Card */}
          <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 space-y-1.5 font-mono text-xs">
            <span className="text-[10px] uppercase font-bold text-neutral-500 block">
              Authorization Route
            </span>
            <div className="flex items-center gap-1.5 text-neutral-800">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>
                Your request will be routed to {approverPreview.approverRole}:{" "}
                <strong className="text-neutral-900">{approverPreview.approverName}</strong>
              </span>
            </div>
            {approverPreview.isEscalated && (
              <p className="text-[11px] text-amber-700 bg-amber-50 p-1.5 rounded border border-amber-200">
                {approverPreview.escalationReason}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsApplyModalOpen(false)}
              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold shadow-xs disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Submit Leave Application
            </button>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
