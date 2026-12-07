"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LeaveStatus, LeaveType, RoleLevel } from "@prisma/client";
import {
  Plus,
  Loader2,
  UserCheck,
  AlertTriangle,
  CheckSquare,
  CalendarDays,
  Inbox,
} from "lucide-react";
import Link from "next/link";
import { SlideOver } from "@/components/ui/slide-over";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { ResponsiveDateInput } from "@/components/ui/responsive-date-input";
import { toast } from "@/components/ui/toast";
import { applyLeaveAction, cancelLeaveAction } from "@/actions/leaves";
import { ApproverPreviewInfo } from "@/lib/leave-routing";
import { ApproverDirectoryData, ApproverOption } from "@/lib/approver-directory";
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

interface LeavesClientProps {
  user: {
    id: string;
    name: string;
    employeeId: string;
    roleLevel: RoleLevel;
  };
  dynamicBalances: DynamicLeaveBalance[];
  approverPreview: ApproverPreviewInfo;
  approverDirectory: ApproverDirectoryData;
  leaveHistory: PersonalLeaveRecord[];
  pendingApprovalsCount?: number;
}

const leaveTypeBadges: Record<string, string> = {
  CASUAL: "bg-blue-50 text-blue-700",
  SICK: "bg-rose-50 text-rose-700",
  EARNED: "bg-emerald-50 text-emerald-700",
  SHORT_PERMISSION: "bg-purple-50 text-purple-700",
  MATERNITY: "bg-pink-50 text-pink-700",
  PATERNITY: "bg-cyan-50 text-cyan-700",
  COMPENSATORY: "bg-indigo-50 text-indigo-700",
  BEREAVEMENT: "bg-slate-100 text-slate-700",
  UNPAID: "bg-orange-50 text-orange-700",
  SPECIAL: "bg-violet-50 text-violet-700",
};

const statusBadgeStyles: Record<LeaveStatus, string> = {
  [LeaveStatus.PENDING]: "bg-amber-50 text-amber-700",
  [LeaveStatus.APPROVED]: "bg-[#E8F4ED] text-[#006837]",
  [LeaveStatus.REJECTED]: "bg-red-50 text-red-700",
  [LeaveStatus.CANCELLED]: "bg-gray-100 text-gray-600",
};

const statusDot: Record<LeaveStatus, string> = {
  [LeaveStatus.PENDING]: "bg-amber-500",
  [LeaveStatus.APPROVED]: "bg-[#1E9A5A]",
  [LeaveStatus.REJECTED]: "bg-red-500",
  [LeaveStatus.CANCELLED]: "bg-gray-400",
};

const balanceBarColors: Record<string, string> = {
  blue: "bg-blue-500",
  rose: "bg-rose-500",
  emerald: "bg-[#1E9A5A]",
  purple: "bg-purple-500",
  amber: "bg-amber-500",
  cyan: "bg-cyan-500",
};

const prettify = (val: string) =>
  val
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

const inputClass =
  "w-full h-11 rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900 focus:border-[#006837] focus:outline-none focus:ring-2 focus:ring-[#006837]/20 sm:text-sm";

export function LeavesClient({
  user,
  dynamicBalances,
  approverPreview,
  approverDirectory,
  leaveHistory,
  pendingApprovalsCount = 0,
}: LeavesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const activeLeaveTypes = dynamicBalances.filter((b) => b.isActive);
  const leaveTypeNameMap = new Map(dynamicBalances.map((b) => [b.code, b.name]));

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
    leaveType: (activeLeaveTypes[0]?.code as LeaveType) || LeaveType.CASUAL,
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
          `Leave application submitted successfully. Routed to ${currentSelectedApprover?.name || approverPreview.approverName
          } for authorization.`
        );
        window.dispatchEvent(new Event("iems:approvals-updated"));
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
        window.dispatchEvent(new Event("iems:approvals-updated"));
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

  const openApply = () => {
    setFieldErrors({});
    if (
      activeLeaveTypes.length > 0 &&
      !activeLeaveTypes.some((b) => b.code === form.leaveType)
    ) {
      setForm((prev) => ({
        ...prev,
        leaveType: activeLeaveTypes[0].code as LeaveType,
      }));
    }
    setIsApplyModalOpen(true);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl">Leaves</h1>
          <p className="mt-1 text-sm text-gray-500">
            Check your balance, apply for leave and track requests.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {(isManagerOrAdmin || pendingApprovalsCount > 0) && (
            <Link
              href="/leaves/approvals"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006837]/40"
            >
              <CheckSquare className="h-4 w-4 text-[#006837]" />
              Approvals
              {pendingApprovalsCount > 0 && (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">
                  {pendingApprovalsCount}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={openApply}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#006837] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004D29] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#006837]/30 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            Apply for leave
          </button>
        </div>
      </div>

      {/* Balances */}
      <section aria-label="Leave balances" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                {activeLeaveTypes.length === 0 ? (
                  <div className="col-span-full rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
                    No active leave policies are currently configured. Please contact HR.
                  </div>
                ) : (
                  activeLeaveTypes.map((item) => {
                    const usedPct = item.total > 0 ? Math.min(100, (item.used / item.total) * 100) : 0;
                    const bar = balanceBarColors[item.color] || "bg-blue-500";
                    return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm text-gray-500">{item.name}</p>
                    {item.period === "MONTHLY" && (
                      <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-medium text-purple-700">
                        Monthly
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-3xl font-semibold tabular-nums text-gray-900">
                    {item.remaining}
                    <span className="ml-1 text-sm font-normal text-gray-400">/ {item.total}</span>
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${usedPct}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    {item.used} used · {item.remaining} left
                  </p>
                </div>
              );
            })
          )}
            </section>

        {/* Approver hint */ }
          <div className="flex flex-col gap-2 rounded-xl bg-gray-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#006837]" />
              <p className="text-gray-600">
                Your requests go to{" "}
                <span className="font-medium text-gray-900">{approverPreview.approverName}</span>{" "}
                <span className="text-gray-500">({approverPreview.approverRole})</span>
              </p>
            </div>
            {approverPreview.isEscalated && (
              <span className="inline-flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {approverPreview.escalationReason || "Manager absent: escalated to Cluster Manager"}
              </span>
            )}
          </div>

          {/* History */ }
          <section aria-label="Your leave requests" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-gray-900">
                Your requests{" "}
                <span className="font-normal text-gray-400">({leaveHistory.length})</span>
              </h2>
              <span className="hidden text-sm text-gray-500 sm:block">
                You can withdraw pending requests
              </span>
            </div>

            {leaveHistory.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
                <Inbox className="h-9 w-9 text-gray-300" />
                <p className="mt-3 text-sm font-medium text-gray-900">No leave requests yet</p>
                <p className="mt-1 text-sm text-gray-500">Your applications will show up here.</p>
                <button
                  type="button"
                  onClick={openApply}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#E8F4ED] px-4 text-sm font-medium text-[#006837] hover:bg-[#d6ecde]"
                >
                  <Plus className="h-4 w-4" />
                  Apply for leave
                </button>
              </div>
            ) : (
              <>
                {/* Mobile + small tablet: cards */}
                <ul className="space-y-3 md:hidden">
                  {leaveHistory.map((item) => {
                    const days = calculateDays(
                      new Date(item.startDate).toISOString(),
                      new Date(item.endDate).toISOString()
                    );
                    return (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${leaveTypeBadges[item.leaveType] || "bg-gray-100 text-gray-700"
                              }`}
                          >
                            {leaveTypeNameMap.get(item.leaveType) || prettify(item.leaveType)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${statusBadgeStyles[item.status]
                              }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${statusDot[item.status]}`} />
                            {prettify(item.status)}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2 text-sm text-gray-900">
                          <CalendarDays className="h-4 w-4 text-gray-400" />
                          <span className="tabular-nums">
                            {formatDate(item.startDate)} – {formatDate(item.endDate)}
                          </span>
                          <span className="text-gray-400">·</span>
                          <span className="text-gray-500">
                            {days} {days === 1 ? "day" : "days"}
                          </span>
                        </div>

                        <p className="mt-2 line-clamp-2 text-sm text-gray-600">{item.reason}</p>

                        <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                          <p className="min-w-0 truncate text-xs text-gray-500">
                            Approver: {item.currentApprover.name}
                          </p>
                          {item.status === LeaveStatus.PENDING && (
                            <button
                              type="button"
                              onClick={() => handleCancelLeave(item.id)}
                              disabled={isPending}
                              className="h-10 shrink-0 rounded-lg border border-red-200 px-4 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Tablet landscape + desktop: table */}
                <div className="hidden overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50 text-xs font-medium text-gray-500">
                          <th className="px-4 py-3 font-medium">Type</th>
                          <th className="px-4 py-3 font-medium">Dates</th>
                          <th className="px-4 py-3 font-medium">Days</th>
                          <th className="px-4 py-3 font-medium">Reason</th>
                          <th className="hidden px-4 py-3 font-medium lg:table-cell">Approver</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 text-right font-medium">
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {leaveHistory.map((item) => {
                          const days = calculateDays(
                            new Date(item.startDate).toISOString(),
                            new Date(item.endDate).toISOString()
                          );
                          return (
                            <tr key={item.id} className="transition-colors hover:bg-gray-50/70">
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${leaveTypeBadges[item.leaveType] || "bg-gray-100 text-gray-700"
                                    }`}
                                >
                                  {leaveTypeNameMap.get(item.leaveType) || prettify(item.leaveType)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 tabular-nums text-gray-900">
                                {formatDate(item.startDate)} – {formatDate(item.endDate)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                                {days} {days === 1 ? "day" : "days"}
                              </td>
                              <td
                                className="max-w-[14rem] truncate px-4 py-3 text-gray-600"
                                title={item.reason}
                              >
                                {item.reason}
                              </td>
                              <td className="hidden whitespace-nowrap px-4 py-3 text-gray-600 lg:table-cell">
                                {item.currentApprover.name}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${statusBadgeStyles[item.status]
                                    }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${statusDot[item.status]}`}
                                  />
                                  {prettify(item.status)}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                {item.status === LeaveStatus.PENDING && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelLeave(item.id)}
                                    disabled={isPending}
                                    className="h-9 rounded-lg px-3 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                  >
                                    Withdraw
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* SLIDE-OVER: APPLY LEAVE */ }
          <SlideOver
            isOpen={isApplyModalOpen}
            onClose={() => setIsApplyModalOpen(false)}
            title="Apply for leave"
            description="Choose your dates and who should approve."
            width="max-w-xl"
          >
            <form onSubmit={handleApplySubmit} className="space-y-5">
              <div>
                <label htmlFor="leave-type" className="mb-1.5 block text-sm font-medium text-gray-700">
                  Leave type
                </label>
                <ResponsiveSelect
                  id="leave-type"
                  label="Leave type"
                  value={form.leaveType}
                  onChange={(e) =>
                    setForm({ ...form, leaveType: e.target.value as LeaveType })
                  }
                  className={inputClass}
                  required
                >
                  {activeLeaveTypes.length === 0 ? (
                    <option value="" disabled>
                      No active leave types available
                    </option>
                  ) : (
                    activeLeaveTypes.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name} · {b.remaining} {b.period === "MONTHLY" ? "left this month" : "days left"}
                      </option>
                    ))
                  )}
                </ResponsiveSelect>
                {fieldErrors.leaveType && (
                  <p className="mt-1.5 text-sm text-red-600">{fieldErrors.leaveType}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="leave-start" className="mb-1.5 block text-sm font-medium text-gray-700">
                    From
                  </label>
                  <ResponsiveDateInput
                    id="leave-start"
                    label="From Date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className={inputClass}
                    required
                  />
                  {fieldErrors.startDate && (
                    <p className="mt-1.5 text-sm text-red-600">{fieldErrors.startDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="leave-end" className="mb-1.5 block text-sm font-medium text-gray-700">
                    To
                  </label>
                  <ResponsiveDateInput
                    id="leave-end"
                    label="To Date"
                    min={form.startDate}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className={inputClass}
                    required
                  />
                  {fieldErrors.endDate && (
                    <p className="mt-1.5 text-sm text-red-600">{fieldErrors.endDate}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#E8F4ED] px-4 py-3 text-sm">
                <span className="text-[#006837]">Total duration</span>
                <span className="font-semibold text-[#006837]">
                  {currentSelectionDays} {currentSelectionDays === 1 ? "day" : "days"}
                </span>
              </div>

              <div>
                <label htmlFor="leave-reason" className="mb-1.5 block text-sm font-medium text-gray-700">
                  Reason
                </label>
                <textarea
                  id="leave-reason"
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Briefly explain why you need leave"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 focus:border-[#006837] focus:outline-none focus:ring-2 focus:ring-[#006837]/20 sm:text-sm"
                  required
                />
                {fieldErrors.reason && (
                  <p className="mt-1.5 text-sm text-red-600">{fieldErrors.reason}</p>
                )}
              </div>

              {/* Approver */}
              <fieldset className="space-y-3 rounded-xl border border-gray-200 p-4">
                <legend className="flex items-center gap-1.5 px-1 text-sm font-medium text-gray-700">
                  <UserCheck className="h-4 w-4 text-[#006837]" />
                  Send to
                </legend>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="leave-dept" className="mb-1.5 block text-sm text-gray-600">
                      Department
                    </label>
                    <ResponsiveSelect
                      id="leave-dept"
                      label="Department"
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
                      className={inputClass}
                    >
                      {approverDirectory.departments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name} ({dept.code})
                        </option>
                      ))}
                      <option value="EXECUTIVE">Executive / Corporate HR</option>
                    </ResponsiveSelect>
                  </div>

                  <div>
                    <label htmlFor="leave-approver" className="mb-1.5 block text-sm text-gray-600">
                      Approver
                    </label>
                    <ResponsiveSelect
                      id="leave-approver"
                      label="Approver"
                      value={selectedApproverId}
                      onChange={(e) => setSelectedApproverId(e.target.value)}
                      className={inputClass}
                    >
                      {availableApprovers.map((appr) => (
                        <option key={appr.id} value={appr.id}>
                          {appr.name} · {appr.designationTitle} {appr.isHead ? "(Head)" : ""}
                        </option>
                      ))}
                      {selectedDeptId !== "EXECUTIVE" && (
                        <optgroup label="Global fallback approvers">
                          {approverDirectory.executiveApprovers.map((appr) => (
                            <option key={`exec-${appr.id}`} value={appr.id}>
                              {appr.name} · {appr.designationTitle}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </ResponsiveSelect>
                  </div>
                </div>

                <p className="text-sm text-gray-500">
                  Will be sent to{" "}
                  <span className="font-medium text-gray-900">
                    {currentSelectedApprover?.name || "your default approver"}
                  </span>
                  {currentSelectedApprover?.designationTitle
                    ? `, ${currentSelectedApprover.designationTitle}`
                    : ""}
                  .
                </p>
              </fieldset >

              <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="h-11 rounded-xl border border-gray-200 px-5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending || activeLeaveTypes.length === 0}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#006837] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004D29] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#006837]/30 disabled:opacity-60"
                >
                  {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isPending ? "Submitting…" : "Submit request"}
                </button>
              </div>
            </form >
          </SlideOver >
      </div >
  );
}