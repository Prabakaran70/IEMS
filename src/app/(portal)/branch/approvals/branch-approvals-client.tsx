"use client";

import React, { useState } from "react";
import { Briefcase, CalendarCheck, CheckSquare, Layers } from "lucide-react";
import { ApprovalsClient } from "@/app/(portal)/on-duty/approvals/approvals-client";
import { LeaveApprovalsClient, PendingLeaveItem } from "@/app/(portal)/leaves/approvals/approvals-client";
import { MovementLogItem } from "@/components/on-duty/movement-history";

interface BranchApprovalsHubClientProps {
  branchName: string;
  userRole: string;
  isReadOnly?: boolean;
  // Outdoor duty data
  pendingODRequests: any[];
  recentODLogs: MovementLogItem[];
  floorStatus: {
    totalStaff: number;
    insideOffice: number;
    outOnDuty: number;
  };
  // Leave data
  pendingLeaves: PendingLeaveItem[];
}

export function BranchApprovalsHubClient({
  branchName,
  userRole,
  isReadOnly = false,
  pendingODRequests,
  recentODLogs,
  floorStatus,
  pendingLeaves,
}: BranchApprovalsHubClientProps) {
  const [activeTab, setActiveTab] = useState<"on-duty" | "leaves">("leaves");

  const pendingLeavesCount = pendingLeaves.length;
  const pendingODCount = pendingODRequests.length;
  const totalPending = pendingLeavesCount + pendingODCount;

  return (
    <div className="space-y-6">
      {/* Header Hub Card */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-lg bg-[#E8F4ED] text-[#006837]">
                <CheckSquare className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-[#111827]">Branch Approvals Hub</h1>
                <p className="text-xs text-[#6B7280]">
                  Operational command center for {branchName} • Review staff movements and leave requests
                </p>
              </div>
            </div>
          </div>

          {/* Quick Counter Pills */}
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${totalPending > 0
                  ? "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
                  : "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]"
                }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" />
              {totalPending} Total Action{totalPending === 1 ? "" : "s"} Required
            </span>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] mt-6 -mb-5 pt-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab("leaves")}
            className={`flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === "leaves"
                ? "border-[#006837] text-[#006837]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Leave Applications</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingLeavesCount > 0
                  ? "bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]"
                  : "bg-[#F1F3F5] text-[#6B7280]"
              }`}
            >
              {pendingLeavesCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("on-duty")}
            className={`flex items-center gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === "on-duty"
                ? "border-[#006837] text-[#006837]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Outdoor Duty & Movement</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingODCount > 0
                  ? "bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]"
                  : "bg-[#F1F3F5] text-[#6B7280]"
              }`}
            >
              {pendingODCount}
            </span>
          </button>
        </div>
      </div>

    {/* Active Tab Content */ }
  {
    activeTab === "leaves" ? (
      <div className="bg-transparent">
        <LeaveApprovalsClient
          pendingLeaves={pendingLeaves}
          userRole={userRole}
          isReadOnly={isReadOnly}
        />
      </div>
    ) : (
    <div className="bg-transparent">
      <ApprovalsClient
        pendingRequests={pendingODRequests}
        recentLogs={recentODLogs}
        floorStatus={floorStatus}
        branchName={branchName}
        isReadOnly={isReadOnly}
      />
    </div>
  )
  }
    </div >
  );
}
