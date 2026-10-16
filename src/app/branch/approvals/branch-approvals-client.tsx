"use client";

import React, { useState } from "react";
import { Briefcase, CalendarCheck, CheckSquare, Layers } from "lucide-react";
import { ApprovalsClient } from "@/app/on-duty/approvals/approvals-client";
import { LeaveApprovalsClient, PendingLeaveItem } from "@/app/leaves/approvals/approvals-client";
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
      <div className="bg-white border border-[#E4EAE5] rounded-xl p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-lg bg-[#EDF7F0] text-[#087443]">
                <CheckSquare className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-[#17231C]">Branch Approvals Hub</h1>
                <p className="text-xs text-[#66736A]">
                  Operational command center for {branchName} • Review staff movements and leave requests
                </p>
              </div>
            </div>
          </div>

          {/* Quick Counter Pills */}
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                totalPending > 0
                  ? "bg-[#FEF6EE] text-[#B54708] border-[#F9DBAF]"
                  : "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-current" />
              {totalPending} Total Action{totalPending === 1 ? "" : "s"} Required
            </span>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center gap-2 border-b border-[#E4EAE5] mt-6 -mb-5 pt-2">
          <button
            onClick={() => setActiveTab("leaves")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === "leaves"
                ? "border-[#087443] text-[#087443]"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Leave Applications</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingLeavesCount > 0
                  ? "bg-[#FEF6EE] text-[#B54708] border border-[#F9DBAF]"
                  : "bg-[#F0F2F1] text-[#66736A]"
              }`}
            >
              {pendingLeavesCount}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("on-duty")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === "on-duty"
                ? "border-[#087443] text-[#087443]"
                : "border-transparent text-[#66736A] hover:text-[#17231C]"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Outdoor Duty & Movement</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingODCount > 0
                  ? "bg-[#FEF6EE] text-[#B54708] border border-[#F9DBAF]"
                  : "bg-[#F0F2F1] text-[#66736A]"
              }`}
            >
              {pendingODCount}
            </span>
          </button>
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === "leaves" ? (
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
      )}
    </div>
  );
}
