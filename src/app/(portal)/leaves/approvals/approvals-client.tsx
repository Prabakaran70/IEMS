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
import { toast } from "@/components/ui/toast";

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

export function LeaveApprovalsClient({
  pendingLeaves,
  userRole,
}: LeaveApprovalsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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
    startTransition(async () => {
      const res = await approveLeaveAction(leave.id);
      if (res.success) {
        toast.success(`Leave request for ${leave.user.name} approved successfully.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to approve leave request.");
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
        toast.success(`Leave request for ${rejectingLeave.user.name} rejected.`);
        router.refresh();
      } else {
        setRejectionError(res.error || "Failed to reject leave.");
      }
    });
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#E5E7EB] gap-3">
        <div>
          <h1 className="text-base font-bold text-[#111827] font-sans tracking-tight">
            Leave Requests Authorization Queue
          </h1>
          <p className="text-xs text-[#6B7280] font-mono mt-0.5">
            Role: <strong className="text-[#111827]">{userRole}</strong> &bull; Multi-tier dynamic approval routing with product capacity safeguards
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] font-bold">
            {pendingLeaves.length} Pending Requests
          </span>
        </div>
      </div>

      {/* PENDING APPROVALS QUEUE */}
      <div className="space-y-3">
        {pendingLeaves.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center text-xs font-mono space-y-2 shadow-2xs">
            <div className="w-12 h-12 rounded-xl bg-[#E8F4ED] flex items-center justify-center mx-auto text-[#006837]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="font-semibold text-[#111827] text-sm">
              All Leave Approvals Up to Date
            </p>
            <p className="text-[#6B7280]">
              There are no pending leave applications awaiting your review.
            </p>
          </div>
        ) : (
          pendingLeaves.map((leave) => {
            const daysCount = calculateDays(leave.startDate, leave.endDate);
            return (
              <div
                key={leave.id}
                className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-3 shadow-2xs hover:border-[#D1D5DB] transition-colors"
              >
                {/* Card Top Strip */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2.5 border-b border-[#F1F3F5] gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-bold text-[#111827] text-sm">
                        {leave.user.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#6B7280]">
                        ({leave.user.employeeId})
                      </span>
                      <span className="text-[#D1D5DB]">&bull;</span>
                      <span className="text-[#374151]">
                        {leave.user.designation.title}
                      </span>
                      {leave.user.branch && (
                        <>
                          <span className="text-[#D1D5DB]">&bull;</span>
                          <span className="text-[#6B7280] font-mono text-[11px]">
                            {leave.user.branch.code} - {leave.user.branch.name}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {leave.user.product && (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border bg-[#F1F3F5] text-[#374151] border-[#E5E7EB] font-mono">
                          {leave.user.product.name}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border font-mono ${leaveTypeBadges[leave.leaveType]
                          }`}
                      >
                        {leave.leaveType}
                      </span>
                    </div>
                  </div>

                  {/* CAPACITY WARNING ALERT BANNER */}
                  {leave.capacityAlert?.hasRisk && (
                    <div className="p-3 rounded-lg border text-xs font-mono flex items-start gap-2 bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]">
                      <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                      <div className="flex-1 font-medium">
                        {leave.capacityAlert.warningMessage ||
                          "[CAPACITY WARNING] Approving may cause critical understaffing for this product line."}
                      </div>
                    </div>
                  )}

                  {/* Leave Date Range & Reason Details */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-[#F7F8FA] p-3.5 rounded-lg border border-[#E5E7EB] font-mono">
                    <div>
                      <span className="text-[#6B7280] text-[10px] block uppercase font-semibold">
                        Leave Duration
                      </span>
                      <span className="font-bold text-[#111827]">
                        {formatDate(leave.startDate)} &ndash; {formatDate(leave.endDate)}
                      </span>
                      <span className="text-[#6B7280] text-[11px] ml-1">
                        ({daysCount} {daysCount === 1 ? "day" : "days"})
                      </span>
                    </div>

                    <div className="md:col-span-2">
                      <span className="text-[#6B7280] text-[10px] block uppercase font-semibold">
                        Employee Statement / Reason
                      </span>
                      <span className="text-[#374151] font-sans italic">
                        &ldquo;{leave.reason}&rdquo;
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenReject(leave)}
                        disabled={isPending}
                        className="px-3.5 py-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] text-xs font-semibold font-mono transition-colors disabled:opacity-50"
                      >
                        Reject
                      </button>

                      <button
                        type="button"
                        onClick={() => handleApprove(leave)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold font-mono shadow-2xs transition-colors disabled:opacity-50 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                      >
                        {isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#FFD200]" />
                        )}
                        Approve Leave
                      </button>
                    </div>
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
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        Rejection Reason <span className="text-[#DC2626]">*</span>
                      </label>
                      <textarea
                        rows={3}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="e.g. Critical customer audit scheduled; insufficient product line staffing on selected dates."
                        className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-[#111827]"
                        required
                      />
                      {rejectionError && (
                        <p className="text-[11px] text-[#DC2626] mt-1 font-mono">
                          {rejectionError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                      <button
                        type="button"
                        onClick={() => setRejectingLeave(null)}
                        className="px-3.5 py-1.5 rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F1F3F5] text-xs font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="px-4 py-1.5 rounded-lg bg-[#DC2626] text-white hover:bg-[#B91C1C] text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
                      >
                        Confirm Rejection
                      </button>
                    </div>
                  </form>
                </Modal>
              </div>
            );
          }
