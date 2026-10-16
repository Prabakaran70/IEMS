"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LeaveStatus, LeaveType } from "@prisma/client";
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Calendar,
  Building2,
  Briefcase,
  AlertCircle,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { approveLeaveAction, rejectLeaveAction } from "@/actions/leaves";
import { Modal } from "@/components/ui/modal";

export interface PendingLeaveItem {
  id: string;
  leaveType: LeaveType;
  startDate: Date | string;
  endDate: Date | string;
  reason: string;
  status: LeaveStatus;
  createdAt: Date | string;
  user: {
    id: string;
    name: string;
    employeeId: string;
    designation: {
      title: string;
    };
    branch?: {
      name: string;
      code: string;
    } | null;
    product?: {
      id: string;
      name: string;
    } | null;
  };
  capacityAlert?: {
    hasRisk: boolean;
    warningMessage?: string;
  } | null;
}

interface LeaveApprovalsClientProps {
  pendingLeaves: PendingLeaveItem[];
  userRole: string;
  isReadOnly?: boolean;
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

export function LeaveApprovalsClient({
  pendingLeaves,
  userRole,
  isReadOnly = false,
}: LeaveApprovalsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Reject modal state
  const [rejectingLeave, setRejectingLeave] = useState<PendingLeaveItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState<string | null>(null);

  const formatDate = (val: Date | string) => {
    const d = new Date(val);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const calculateDays = (start: Date | string, end: Date | string) => {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    const days = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, days);
  };

  const handleApprove = (leave: PendingLeaveItem) => {
    setNotification(null);
    startTransition(async () => {
      const res = await approveLeaveAction(leave.id);
      if (res.success) {
        setNotification({
          type: "success",
          message: `Leave request for ${leave.user.name} approved successfully.`,
        });
        router.refresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to approve leave request.",
        });
      }
    });
  };

  const handleOpenReject = (leave: PendingLeaveItem) => {
    setRejectingLeave(leave);
    setRejectionReason("");
    setRejectionError(null);
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingLeave) return;

    if (!rejectionReason.trim()) {
      setRejectionError("Please provide a mandatory reason for rejection.");
      return;
    }

    startTransition(async () => {
      const res = await rejectLeaveAction(rejectingLeave.id, rejectionReason);
      if (res.success) {
        setRejectingLeave(null);
        setNotification({
          type: "success",
          message: `Leave request for ${rejectingLeave.user.name} rejected.`,
        });
        router.refresh();
      } else {
        setRejectionError(res.error || "Failed to reject leave.");
      }
    });
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Leave Requests Authorization Queue
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Role: <strong className="text-neutral-900">{userRole}</strong> &bull; Multi-tier dynamic approval routing with product capacity safeguards
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-bold">
            {pendingLeaves.length} Pending Requests
          </span>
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

      {/* EXECUTIVE AUDIT MODE BANNER FOR SUPER ADMIN */}
      {isReadOnly && (
        <div className="bg-neutral-50 border border-neutral-200 text-neutral-700 text-xs px-4 py-3 rounded-lg flex items-center justify-between shadow-2xs font-mono">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#087443] shrink-0" />
            <span>
              <strong className="text-neutral-900">Executive Audit Mode:</strong> You are monitoring organization-wide leave requests. Operational approvals & rejections are processed directly by Branch Managers and Department Heads.
            </span>
          </div>
        </div>
      )}

      {/* PENDING APPROVALS QUEUE */}
      <div className="space-y-3">
        {pendingLeaves.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-md p-10 text-center text-xs font-mono space-y-2">
            <ShieldCheck className="w-8 h-8 mx-auto text-emerald-600" />
            <p className="font-semibold text-neutral-800 text-sm">
              All Leave Approvals Up to Date
            </p>
            <p className="text-neutral-500">
              There are no pending leave applications awaiting your review.
            </p>
          </div>
        ) : (
          pendingLeaves.map((leave) => {
            const daysCount = calculateDays(leave.startDate, leave.endDate);
            return (
              <div
                key={leave.id}
                className="bg-white border border-neutral-200 rounded-md p-4 space-y-3 shadow-2xs hover:border-neutral-300 transition-colors"
              >
                {/* Card Top Strip */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-neutral-100 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-900 text-sm">
                      {leave.user.name}
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500">
                      ({leave.user.employeeId})
                    </span>
                    <span className="text-neutral-300">&bull;</span>
                    <span className="text-neutral-700">
                      {leave.user.designation.title}
                    </span>
                    {leave.user.branch && (
                      <>
                        <span className="text-neutral-300">&bull;</span>
                        <span className="text-neutral-600 font-mono text-[11px]">
                          {leave.user.branch.code} - {leave.user.branch.name}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {leave.user.product && (
                      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border bg-neutral-100 text-neutral-800 border-neutral-200 font-mono">
                        {leave.user.product.name}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border font-mono ${
                        leaveTypeBadges[leave.leaveType]
                      }`}
                    >
                      {leave.leaveType}
                    </span>
                  </div>
                </div>

                {/* CAPACITY WARNING ALERT BANNER */}
                {leave.capacityAlert?.hasRisk && (
                  <div className="p-2.5 rounded-md border text-xs font-mono flex items-start gap-2 bg-amber-50 text-amber-800 border-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 font-medium">
                      {leave.capacityAlert.warningMessage ||
                        "[CAPACITY WARNING] Approving may cause critical understaffing for this product line."}
                    </div>
                  </div>
                )}

                {/* Leave Date Range & Reason Details */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-neutral-50/70 p-3 rounded border border-neutral-100 font-mono">
                  <div>
                    <span className="text-neutral-500 text-[10px] block uppercase">
                      Leave Duration
                    </span>
                    <span className="font-bold text-neutral-900">
                      {formatDate(leave.startDate)} &ndash; {formatDate(leave.endDate)}
                    </span>
                    <span className="text-neutral-500 text-[11px] ml-1">
                      ({daysCount} {daysCount === 1 ? "day" : "days"})
                    </span>
                  </div>

                  <div className="md:col-span-2">
                    <span className="text-neutral-500 text-[10px] block uppercase">
                      Employee Statement / Reason
                    </span>
                    <span className="text-neutral-900 font-sans italic">
                      &ldquo;{leave.reason}&rdquo;
                    </span>
                  </div>
                </div>

                {/* Action Buttons: Operational Managers can Approve/Reject; Super Admin has Read-Only Audit Oversight */}
                {isReadOnly ? (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-100 text-neutral-600 text-xs font-mono font-medium border border-neutral-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
                      Executive Oversight • Governed by Branch / Department
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenReject(leave)}
                      disabled={isPending}
                      className="px-3.5 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold font-mono transition-colors disabled:opacity-50"
                    >
                      Reject
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApprove(leave)}
                      disabled={isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold font-mono shadow-xs transition-colors disabled:opacity-50"
                    >
                      {isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Approve Leave
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* REJECT MODAL */}
      <Modal
        isOpen={!!rejectingLeave}
        onClose={() => setRejectingLeave(null)}
        title="Reject Leave Application"
        description={
          rejectingLeave
            ? `State mandatory reason for rejecting ${rejectingLeave.user.name}'s leave request`
            : ""
        }
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Rejection Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Critical customer audit scheduled; insufficient product line staffing on selected dates."
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              required
            />
            {rejectionError && (
              <p className="text-[11px] text-red-600 mt-1 font-mono">
                {rejectionError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setRejectingLeave(null)}
              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-1.5 rounded-md bg-rose-700 text-white hover:bg-rose-800 text-xs font-semibold shadow-xs disabled:opacity-50"
            >
              Confirm Rejection
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
