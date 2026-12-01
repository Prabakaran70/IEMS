"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, Clock, CalendarCheck, Briefcase, AlertCircle } from "lucide-react";
import { approveLeaveAction, rejectLeaveAction } from "@/actions/leaves";
import { approveOnDutyAction, rejectOnDutyAction } from "@/actions/on-duty";

interface ClusterApprovalsStripProps {
  pendingLeaves: any[];
  pendingODs: any[];
  currentUserId: string;
}

export function ClusterApprovalsStrip({
  pendingLeaves: initialLeaves,
  pendingODs: initialODs,
  currentUserId,
}: ClusterApprovalsStripProps) {
  const [leaves, setLeaves] = useState(initialLeaves);
  const [ods, setODs] = useState(initialODs);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const totalPending = leaves.length + ods.length;

  const handleApproveLeave = async (leaveId: string) => {
    try {
      setProcessingId(leaveId);
      const res = await approveLeaveAction(leaveId);
      if (res.success) {
        setLeaves((prev) => prev.filter((item) => item.id !== leaveId));
      } else {
        alert(res.error || "Failed to approve leave request");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectLeave = async (leaveId: string) => {
    const reason = prompt("Enter mandatory rejection reason:");
    if (!reason || !reason.trim()) return;

    try {
      setProcessingId(leaveId);
      const res = await rejectLeaveAction(leaveId, reason.trim());
      if (res.success) {
        setLeaves((prev) => prev.filter((item) => item.id !== leaveId));
      } else {
        alert(res.error || "Failed to reject leave request");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveOD = async (odId: string) => {
    try {
      setProcessingId(odId);
      const res = await approveOnDutyAction(odId);
      if (res.success) {
        setODs((prev) => prev.filter((item) => item.id !== odId));
      } else {
        alert(res.error || "Failed to approve On-Duty pass");
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectOD = async (odId: string) => {
    const reason = prompt("Enter mandatory rejection reason:");
    if (!reason || !reason.trim()) return;

    try {
      setProcessingId(odId);
      const res = await rejectOnDutyAction(odId, reason.trim());
      if (res.success) {
        setODs((prev) => prev.filter((item) => item.id !== odId));
      } else {
        alert(res.error || "Failed to reject On-Duty pass");
      }
    } finally {
      setProcessingId(null);
    }
  };

  if (totalPending === 0) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-semibold text-neutral-900 block font-sans">
              Pending Approvals
            </span>
            <span className="text-xs text-neutral-500 font-sans">
              All caught up &mdash; no pending requests awaiting your review
            </span>
          </div>
        </div>
        <span className="self-start sm:self-auto text-[11px] px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-neutral-600 font-medium font-sans shrink-0">
          Up to date
        </span>
      </div>
    );
  }

  return (
    <div className="bg-amber-50/60 border border-amber-200 rounded-md p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-800" />
          <h3 className="text-xs font-bold font-sans text-amber-900 uppercase tracking-wider">
            Pending Requests ({totalPending})
          </h3>
        </div>
        <span className="text-[11px] font-sans px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-semibold">
          Requires Action
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Pending Leaves */}
        {leaves.map((leave) => {
          const start = new Date(leave.startDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
          const end = new Date(leave.endDate).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });

          return (
            <div
              key={leave.id}
              className="bg-white border border-amber-200/80 rounded p-3 flex flex-col justify-between shadow-2xs"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold text-neutral-900">
                    <CalendarCheck className="w-3.5 h-3.5 text-amber-700" />
                    <span>{leave.user.name}</span>
                    <span className="text-[10px] text-neutral-400 font-mono">({leave.user.employeeId})</span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                    {leave.leaveType}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-600 font-mono">
                  {leave.user.branch?.name || "Branch"} &bull; {start} to {end}
                </div>
                <div className="text-xs text-neutral-700 mt-1.5 italic bg-neutral-50 p-1.5 rounded border border-neutral-100">
                  &ldquo;{leave.reason}&rdquo;
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-neutral-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleRejectLeave(leave.id)}
                  disabled={processingId === leave.id}
                  className="px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-rose-50 rounded-md border border-rose-200 transition-colors"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveLeave(leave.id)}
                  disabled={processingId === leave.id}
                  className="px-3 py-1 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-md transition-colors shadow-2xs focus:ring-2 focus:ring-[#FFD200]"
                >
                  Approve
                </button>
              </div>
            </div>
          );
        })}

        {/* Pending ODs */}
        {ods.map((od) => (
          <div
            key={od.id}
            className="bg-white border border-amber-200/80 rounded p-3 flex flex-col justify-between shadow-2xs"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs mb-1">
                <div className="flex flex-wrap items-center gap-1.5 font-semibold text-neutral-900">
                  <Briefcase className="w-3.5 h-3.5 text-blue-700" />
                  <span>{od.user.name}</span>
                  <span className="text-[10px] text-neutral-400 font-mono">({od.user.employeeId})</span>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold border border-blue-200">
                  ON-DUTY PASS
                </span>
              </div>
              <div className="text-[11px] text-neutral-600 font-mono">
                {od.branch?.name || "Branch"} &bull; Destination: {od.destination}
              </div>
              <div className="text-xs text-neutral-700 mt-1.5 italic bg-neutral-50 p-1.5 rounded border border-neutral-100">
                &ldquo;{od.purpose}&rdquo;
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-neutral-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleRejectOD(od.id)}
                disabled={processingId === od.id}
                className="px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-rose-50 rounded-md border border-rose-200 transition-colors"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleApproveOD(od.id)}
                disabled={processingId === od.id}
                className="px-3 py-1 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-md transition-colors shadow-2xs focus:ring-2 focus:ring-[#FFD200]"
              >
                Approve
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
