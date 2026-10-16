"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Users,
  Building2,
  Clock,
  Compass,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { approveOnDutyAction, rejectOnDutyAction } from "@/actions/on-duty";
import { MovementHistory, MovementLogItem } from "@/components/on-duty/movement-history";
import { Modal } from "@/components/ui/modal";

interface PendingRequestItem {
  id: string;
  createdAt: Date | string;
  purpose: string;
  destination: string;
  expectedReturnTime: Date | string;
  status: string;
  user: {
    id: string;
    name: string;
    employeeId: string;
    designation: {
      title: string;
    };
    product?: {
      id: string;
      name: string;
    } | null;
  };
  branch: {
    id: string;
    name: string;
    code: string;
  };
}

interface FloorStatusData {
  totalStaff: number;
  insideOffice: number;
  outOnDuty: number;
}

interface ApprovalsClientProps {
  pendingRequests: PendingRequestItem[];
  recentLogs: MovementLogItem[];
  floorStatus: FloorStatusData;
  branchName: string;
  isReadOnly?: boolean;
}

export function ApprovalsClient({
  pendingRequests,
  recentLogs,
  floorStatus,
  branchName,
  isReadOnly = false,
}: ApprovalsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Reject modal state
  const [rejectingItem, setRejectingItem] = useState<PendingRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const formatTime = (val: Date | string) => {
    return new Date(val).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleApprove = (req: PendingRequestItem) => {
    setNotification(null);
    startTransition(async () => {
      const res = await approveOnDutyAction(req.id);
      if (res.success) {
        setNotification({
          type: "success",
          message: `Outdoor duty request for ${req.user.name} (${req.destination}) APPROVED.`,
        });
        router.refresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to approve request",
        });
      }
    });
  };

  const handleOpenReject = (req: PendingRequestItem) => {
    setRejectingItem(req);
    setRejectReason("");
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingItem) return;

    startTransition(async () => {
      const res = await rejectOnDutyAction(rejectingItem.id, rejectReason);
      if (res.success) {
        setRejectingItem(null);
        setNotification({
          type: "success",
          message: `Outdoor duty request for ${rejectingItem.user.name} rejected.`,
        });
        router.refresh();
      } else {
        setNotification({
          type: "error",
          message: res.error || "Failed to reject request",
        });
      }
    });
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Outdoor Duty Approvals
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Branch: <strong className="text-neutral-900">{branchName}</strong> &bull; Review and approve outdoor duty requests
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-bold">
            {pendingRequests.length} Pending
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

      {/* ACTIVE FLOOR STATUS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-neutral-500 block">
              Total Stationed Staff
            </span>
            <span className="text-xl font-bold font-mono text-neutral-900">
              {floorStatus.totalStaff}
            </span>
          </div>
          <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-neutral-500 block">
              Inside Branch Office
            </span>
            <span className="text-xl font-bold font-mono text-emerald-700">
              {floorStatus.insideOffice}
            </span>
          </div>
          <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700">
            <Building2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md p-3.5 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-neutral-500 block">
              Active Out On Duty
            </span>
            <span className="text-xl font-bold font-mono text-blue-700">
              {floorStatus.outOnDuty}
            </span>
          </div>
          <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-700">
            <Compass className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* EXECUTIVE AUDIT MODE BANNER FOR SUPER ADMIN */}
      {isReadOnly && (
        <div className="bg-neutral-50 border border-neutral-200 text-neutral-700 text-xs px-4 py-3 rounded-lg flex items-center justify-between shadow-2xs font-mono">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#087443] shrink-0" />
            <span>
              <strong className="text-neutral-900">Executive Audit Mode:</strong> You are monitoring company-wide outdoor duty and field movement requests. Operational approvals & declines are governed by Branch Managers and Department Heads.
            </span>
          </div>
        </div>
      )}

      {/* PENDING APPROVALS QUEUE */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-neutral-600" />
            <h2 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight">
              Pending Requests ({pendingRequests.length})
            </h2>
          </div>
          <span className="text-[11px] font-mono text-neutral-500">
            Quick approve or decline
          </span>
        </div>

        <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
          {pendingRequests.length === 0 ? (
            <div className="p-8 text-center text-neutral-500 text-xs font-mono space-y-1">
              <ShieldCheck className="w-7 h-7 mx-auto text-emerald-600" />
              <p className="font-semibold text-neutral-800">No pending outdoor duty requests</p>
              <p className="text-[11px] text-neutral-400">
                All requests have been reviewed.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 hover:bg-neutral-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  {/* Left Column: Requester details */}
                  <div className="space-y-1 min-w-[200px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-neutral-900 text-sm">
                        {req.user.name}
                      </span>
                      <span className="text-[10px] font-mono text-neutral-500">
                        ({req.user.employeeId})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-neutral-600">
                      <span>{req.user.designation.title}</span>
                      {req.user.product && (
                        <>
                          <span className="text-neutral-300">&bull;</span>
                          <span className="px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 text-neutral-700 font-mono text-[10px]">
                            {req.user.product.name}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Middle Column: Purpose & Destination */}
                  <div className="space-y-1 flex-1 font-mono text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-800">
                        {req.purpose}
                      </span>
                      <ArrowRight className="w-3 h-3 text-neutral-400" />
                      <span className="text-neutral-900 font-medium">
                        {req.destination}
                      </span>
                    </div>
                    <div className="text-neutral-500 flex items-center gap-3 text-[10px]">
                      <span>Requested: {formatTime(req.createdAt)}</span>
                      <span>&bull;</span>
                      <span className="text-neutral-700 font-semibold">
                        Expected Return: {formatTime(req.expectedReturnTime)}
                      </span>
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  {isReadOnly ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-100 text-neutral-600 text-xs font-mono font-medium border border-neutral-200">
                        <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
                        Executive Oversight • Governed by Branch
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenReject(req)}
                        disabled={isPending}
                        className="px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold font-mono transition-colors disabled:opacity-50"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApprove(req)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold font-mono shadow-xs transition-colors disabled:opacity-50"
                      >
                        {isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        Approve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* HISTORICAL MOVEMENT REGISTER LOG */}
      <MovementHistory
        logs={recentLogs}
        title="Branch Outdoor Duty History"
        subtitle="Recent approvals and return records"
      />

      {/* REJECT MODAL */}
      <Modal
        isOpen={!!rejectingItem}
        onClose={() => setRejectingItem(null)}
        title="Decline Outdoor Duty Request"
        description={
          rejectingItem
            ? `Decline request for ${rejectingItem.user.name} (${rejectingItem.destination})`
            : ""
        }
      >
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Rejection Reason (Optional)
            </label>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Branch staffing shortage, reschedule for afternoon"
              className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setRejectingItem(null)}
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
