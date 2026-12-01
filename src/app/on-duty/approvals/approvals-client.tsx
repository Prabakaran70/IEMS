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
import { toast } from "@/components/ui/toast";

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
  branch?: {
    id: string;
    name: string;
    code: string;
  } | null;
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
}: ApprovalsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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
    startTransition(async () => {
      const res = await approveOnDutyAction(req.id);
      if (res.success) {
        toast.success(`Outdoor duty request for ${req.user.name} (${req.destination}) APPROVED.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to approve request");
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
        toast.success(`Outdoor duty request for ${rejectingItem.user.name} rejected.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to reject request");
      }
    });
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#E5E7EB] gap-3">
        <div>
          <h1 className="text-base font-bold text-[#111827] font-sans tracking-tight">
            Outdoor Duty Approvals
          </h1>
          <p className="text-xs text-[#6B7280] font-mono mt-0.5">
            Branch: <strong className="text-[#111827]">{branchName}</strong> &bull; Review and approve outdoor duty requests
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] font-bold">
            {pendingRequests.length} Pending
          </span>
        </div>
      </div>

      {/* ACTIVE FLOOR STATUS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#6B7280] block font-semibold">
              Total Stationed Staff
            </span>
            <span className="text-xl font-bold font-mono text-[#111827]">
              {floorStatus.totalStaff}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#F1F3F5] flex items-center justify-center text-[#374151]">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#6B7280] block font-semibold">
              Inside Branch Office
            </span>
            <span className="text-xl font-bold font-mono text-[#006837]">
              {floorStatus.insideOffice}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#E8F4ED] flex items-center justify-center text-[#006837]">
            <Building2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#6B7280] block font-semibold">
              Active Out On Duty
            </span>
            <span className="text-xl font-bold font-mono text-[#1D4ED8]">
              {floorStatus.outOnDuty}
            </span>
          </div>
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8]">
            <Compass className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* PENDING APPROVALS QUEUE */}
      <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#006837]" />
              <h2 className="text-xs font-bold text-[#111827] uppercase font-mono tracking-tight">
                Pending Requests ({pendingRequests.length})
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#6B7280]">
              Quick approve or decline
            </span>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-2xs">
            {pendingRequests.length === 0 ? (
              <div className="p-8 text-center text-[#6B7280] text-xs font-mono space-y-1">
                <ShieldCheck className="w-7 h-7 mx-auto text-[#006837]" />
                <p className="font-semibold text-[#111827]">No pending outdoor duty requests</p>
                <p className="text-[11px] text-[#9CA3AF]">
                  All requests have been reviewed.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E7EB]">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 hover:bg-[#E8F4ED]/20 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                  >
                    {/* Left Column: Requester details */}
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#111827] text-sm">
                              {req.user.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#6B7280]">
                              ({req.user.employeeId})
                            </span>
                          </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4B5563]">
                              <span>{req.user.designation.title}</span>
                              {req.user.product && (
                                <>
                                  <span className="text-[#D1D5DB]">&bull;</span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#F1F3F5] border border-[#E5E7EB] text-[#374151] font-mono text-[10px]">
                                    {req.user.product.name}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Middle Column: Purpose & Destination */}
                              <div className="space-y-1 flex-1 min-w-0 font-mono text-[11px]">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[#111827]">
                                    {req.purpose}
                                  </span>
                                  <ArrowRight className="w-3 h-3 text-[#9CA3AF] shrink-0" />
                                  <span className="text-[#111827] font-medium">
                                    {req.destination}
                                  </span>
                                </div>
                                  <div className="text-[#6B7280] flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]">
                                    <span>Requested: {formatTime(req.createdAt)}</span>
                                    <span>&bull;</span>
                                    <span className="text-[#111827] font-semibold">
                                      Expected Return: {formatTime(req.expectedReturnTime)}
                                    </span>
                                  </div>
                                </div>

                                {/* Right Column: Actions */}
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenReject(req)}
                                      disabled={isPending}
                                      className="px-3.5 py-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] text-xs font-semibold font-mono transition-colors disabled:opacity-50"
                                    >
                                      Decline
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleApprove(req)}
                                      disabled={isPending}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold font-mono shadow-2xs transition-colors disabled:opacity-50 focus:ring-2 focus:ring-[#FFD200] focus:outline-none"
                                    >
                                      {isPending ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#FFD200]" />
                                      )}
                                      Approve
                                    </button>
                                  </div>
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
                                <label className="block text-xs font-semibold text-[#374151] mb-1">
                                  Rejection Reason (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="e.g. Branch staffing shortage, reschedule for afternoon"
                                  className="w-full px-3 py-2 text-xs border border-[#E5E7EB] rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#006837] text-[#111827]"
                                />
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                                <button
                                  type="button"
                                  onClick={() => setRejectingItem(null)}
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
