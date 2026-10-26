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
import { toast } from "@/components/ui/toast";
import { applyLeaveAction, cancelLeaveAction } from "@/actions/leaves";
import { ApproverPreviewInfo } from "@/lib/leave-routing";
import { ApproverDirectoryData, ApproverOption } from "@/lib/approver-directory";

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
  approverPreview: ApproverPreviewInfo;
  approverDirectory: ApproverDirectoryData;
  leaveHistory: PersonalLeaveRecord[];
  pendingApprovalsCount?: number;
}

const leaveTypeBadges: Record<string, string> = {
  CASUAL: "bg-blue-50 text-blue-700 border-blue-200",
  SICK: "bg-rose-50 text-rose-700 border-rose-200",
  EARNED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SHORT_PERMISSION: "bg-purple-50 text-purple-700 border-purple-200",
  MATERNITY: "bg-pink-50 text-pink-700 border-pink-200",
  PATERNITY: "bg-cyan-50 text-cyan-700 border-cyan-200",
  COMPENSATORY: "bg-indigo-50 text-indigo-700 border-indigo-200",
  BEREAVEMENT: "bg-slate-50 text-slate-700 border-slate-200",
  UNPAID: "bg-orange-50 text-orange-700 border-orange-200",
  SPECIAL: "bg-violet-50 text-violet-700 border-violet-200",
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
  approverPreview,
  approverDirectory,
  leaveHistory,
  pendingApprovalsCount = 0,
}: LeavesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);

  // Dynamic Approver Selection State
  const [selectedDeptId, setSelectedDeptId] = useState<string>(
    approverDirectory.userDefault.departmentId ||
      (approverDirectory.departments[0]?.id ?? "EXECUTIVE")
  );
  const [selectedApproverId, setSelectedApproverId] = useState<string>(
    approverDirectory.userDefault.approverId
  );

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

  // Cascading approvers list
  const currentDept = approverDirectory.departments.find(
    (d) => d.id === selectedDeptId
  );
  const availableApprovers: ApproverOption[] =
    selectedDeptId === "EXECUTIVE"
      ? approverDirectory.executiveApprovers
      : currentDept?.approvers && currentDept.approvers.length > 0
      ? currentDept.approvers
      : approverDirectory.executiveApprovers;

  const currentSelectedApprover =
    availableApprovers.find((a) => a.id === selectedApproverId) ||
    approverDirectory.executiveApprovers.find((a) => a.id === selectedApproverId) ||
    availableApprovers[0];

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

    startTransition(async () => {
      const res = await applyLeaveAction({
        ...form,
        departmentId: selectedDeptId === "EXECUTIVE" ? null : selectedDeptId,
        approverId: selectedApproverId,
      });
      if (res.success) {
        setIsApplyModalOpen(false);
        toast.success(
          `Leave application submitted successfully. Routed to ${
            currentSelectedApprover?.name || approverPreview.approverName
          } for authorization.`
        );
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  const handleCancelLeave = (leaveId: string) => {
    startTransition(async () => {
      const res = await cancelLeaveAction(leaveId);
      if (res.success) {
        toast.success("Leave application cancelled and withdrawn successfully.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to cancel leave request.");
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
          {(isManagerOrAdmin || pendingApprovalsCount > 0) && (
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

      {/* 1. LEAVE BALANCE CARDS (TOP STRIP) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Casual Leave */}
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
              Casual Leave (CL)
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {balances.casual.used} used
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {balances.casual.remaining}
            <span className="text-xs text-neutral-400 font-normal ml-1">/ {balances.casual.total}</span>
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Available days</p>
        </div>

        {/* Sick Leave */}
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
              Sick Leave (SL)
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
              {balances.sick.used} used
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {balances.sick.remaining}
            <span className="text-xs text-neutral-400 font-normal ml-1">/ {balances.sick.total}</span>
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Available days</p>
        </div>

        {/* Earned Leave */}
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
              Earned Leave (EL)
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
              {balances.earned.used} used
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {balances.earned.remaining}
            <span className="text-xs text-neutral-400 font-normal ml-1">/ {balances.earned.total}</span>
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Accrued balance</p>
        </div>

        {/* Short Permission */}
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
              Short Permission
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200">
              {balances.shortPermission.used} used
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-neutral-900">
            {balances.shortPermission.remaining}
            <span className="text-xs text-neutral-400 font-normal ml-1">/ {balances.shortPermission.total}</span>
          </div>
          <p className="text-[10px] text-neutral-400 font-mono">Monthly allowance</p>
        </div>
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
              <option value={LeaveType.CASUAL}>
                Casual Leave (CL) &bull; {balances.casual.remaining} days remaining
              </option>
              <option value={LeaveType.SICK}>
                Sick Leave (SL) &bull; {balances.sick.remaining} days remaining
              </option>
              <option value={LeaveType.EARNED}>
                Earned Leave (EL) &bull; {balances.earned.remaining} days remaining
              </option>
              <option value={LeaveType.SHORT_PERMISSION}>
                Short Permission &bull; {balances.shortPermission.remaining} remaining this month
              </option>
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

          {/* Dynamic Department & Approver Selection Card */}
          <div className="p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-600 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                Approving Authority & Department Routing
              </span>
              <span className="text-[10px] text-neutral-400 font-mono">Dynamic Escrow</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                  Target Department
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => {
                    const newDeptId = e.target.value;
                    setSelectedDeptId(newDeptId);
                    if (newDeptId === "EXECUTIVE") {
                      if (approverDirectory.executiveApprovers[0]) {
                        setSelectedApproverId(approverDirectory.executiveApprovers[0].id);
                      }
                    } else {
                      const d = approverDirectory.departments.find((x) => x.id === newDeptId);
                      if (d?.approvers[0]) {
                        setSelectedApproverId(d.approvers[0].id);
                      } else if (approverDirectory.executiveApprovers[0]) {
                        setSelectedApproverId(approverDirectory.executiveApprovers[0].id);
                      }
                    }
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                >
                  {approverDirectory.departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                  <option value="EXECUTIVE">Executive / Corporate HR</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                  Specific Approver
                </label>
                <select
                  value={selectedApproverId}
                  onChange={(e) => setSelectedApproverId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                >
                  {availableApprovers.map((appr) => (
                    <option key={appr.id} value={appr.id}>
                      {appr.name} &bull; {appr.designationTitle} {appr.isHead ? "(Head)" : ""}
                    </option>
                  ))}
                  {selectedDeptId !== "EXECUTIVE" && (
                    <optgroup label="Global Fallback Approvers">
                      {approverDirectory.executiveApprovers.map((appr) => (
                        <option key={`exec-${appr.id}`} value={appr.id}>
                          {appr.name} &bull; {appr.designationTitle}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Selected Approver Info Banner */}
            <div className="text-[11px] font-mono text-neutral-600 bg-white p-2 rounded border border-neutral-200/80 flex items-center justify-between">
              <span>Selected Approver:</span>
              <span className="font-semibold text-emerald-800">
                {currentSelectedApprover?.name || "Auto System Default"} &ndash;{" "}
                {currentSelectedApprover?.designationTitle || "Reporting Manager"}
              </span>
            </div>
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
