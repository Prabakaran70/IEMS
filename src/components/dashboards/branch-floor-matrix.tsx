"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Briefcase,
  CalendarCheck,
  AlertOctagon,
  Clock,
  MapPin,
  User,
  Phone,
  Building2,
} from "lucide-react";

interface BranchFloorMatrixProps {
  inOffice: any[];
  outOnDuty: any[];
  onLeave: any[];
  absent: any[];
}

export function BranchFloorMatrix({
  inOffice,
  outOnDuty,
  onLeave,
  absent,
}: BranchFloorMatrixProps) {
  const [activeTab, setActiveTab] = useState<"all" | "office" | "od" | "leave" | "absent">("all");

  const formatTime = (d: string | Date | null) => {
    if (!d) return "--:--";
    return new Date(d).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const totalMembers = inOffice.length + outOnDuty.length + onLeave.length + absent.length;

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-xs overflow-hidden">
      {/* Header & Filter Tabs */}
      <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#F7F8FA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#006837]" />
            <h2 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
              Today&apos;s Team Attendance
            </h2>
          </div>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Live overview of employee presence and outdoor duty assignments
          </p>
        </div>

        {/* Tab Controls for responsive views */}
        <div className="flex items-center gap-1 bg-[#F1F3F5] p-1 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-white font-bold text-[#111827] shadow-xs"
                : "text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            All Team ({totalMembers})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("office")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "office"
                ? "bg-[#E8F4ED] font-bold text-[#006837] border border-[#A9D8BC] shadow-xs"
                : "text-[#6B7280] hover:text-[#006837]"
            }`}
          >
            Office ({inOffice.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("od")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "od"
                ? "bg-[#EFF6FF] font-bold text-[#2563EB] border border-[#BFDBFE] shadow-xs"
                : "text-[#6B7280] hover:text-[#2563EB]"
            }`}
          >
            Outdoor ({outOnDuty.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("leave")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "leave"
                ? "bg-[#FFFBEB] font-bold text-[#B45309] border border-[#FDE68A] shadow-xs"
                : "text-[#6B7280] hover:text-[#B45309]"
            }`}
          >
            Leave ({onLeave.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("absent")}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "absent"
                ? "bg-[#FEF2F2] font-bold text-[#DC2626] border border-[#FECACA] shadow-xs"
                : "text-[#6B7280] hover:text-[#DC2626]"
            }`}
          >
            Absent ({absent.length})
          </button>
        </div>
      </div>

      {/* 4-Column Grid View */}
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#F7F8FA]/40">
        {/* Column 1: In Office */}
        {(activeTab === "all" || activeTab === "office") && (
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#A9D8BC]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#006837] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#006837] animate-pulse" />
                <span>In Office ({inOffice.length})</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] font-semibold border border-[#A9D8BC]">
                At Branch
              </span>
            </div>

            <div className="space-y-2">
              {inOffice.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-[#E5E7EB] text-center text-xs text-[#6B7280]">
                  No staff checked in at branch yet.
                </div>
              ) : (
                inOffice.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-3 rounded-lg border border-[#E5E7EB] bg-white shadow-2xs hover:border-[#006837]/40 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-md bg-neutral-100 border border-neutral-200 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-neutral-600">
                        {item.punchInSelfieUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.punchInSelfieUrl}
                            alt={item.user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          item.user.name.slice(0, 2).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-neutral-900 truncate">
                          {item.user.name}
                        </div>
                        <div className="text-[10px] text-neutral-500 truncate">
                          {item.user.designation?.title} &bull;{" "}
                          <span className="text-neutral-700 font-medium">
                            {item.user.product?.name || "General"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-600">
                      <div className="flex items-center gap-1 text-emerald-700 font-medium text-[11px]">
                        <Clock className="w-3 h-3" />
                        <span>In: {formatTime(item.punchInTime)}</span>
                      </div>
                      {item.punchOutTime && (
                        <div className="text-neutral-500 text-[11px]">
                          Out: {formatTime(item.punchOutTime)}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Column 2: Out on Duty */}
        {(activeTab === "all" || activeTab === "od") && (
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-blue-200">
              <div className="flex items-center gap-1.5 text-xs font-bold font-sans text-blue-800 uppercase">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span>Outdoor Duty ({outOnDuty.length})</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-800 font-medium">
                In Field
              </span>
            </div>

            <div className="space-y-2">
              {outOnDuty.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-neutral-200 text-center text-xs text-neutral-400">
                  No staff on field duty today.
                </div>
              ) : (
                outOnDuty.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-2.5 rounded border border-neutral-200 bg-white shadow-2xs hover:border-blue-300 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-md bg-blue-50 border border-blue-200 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-blue-700">
                        {item.punchInSelfieUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.punchInSelfieUrl}
                            alt={item.user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          item.user.name.slice(0, 2).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-neutral-900 truncate">
                          {item.user.name}
                        </div>
                        <div className="text-[10px] text-neutral-500 truncate">
                          {item.user.designation?.title} &bull; {item.user.product?.name || "Field"}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-neutral-100 space-y-1 text-xs text-neutral-600">
                      <div className="flex items-center gap-1 text-neutral-700 truncate text-[11px]" title={item.destination}>
                        <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                        <span className="truncate">{item.destination}</span>
                      </div>
                      <div className="flex items-center justify-between text-blue-700 font-medium text-[11px]">
                        <span>Out: {formatTime(item.departureTime)}</span>
                        <span>Back: {formatTime(item.expectedReturnTime)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Column 3: On Leave */}
        {(activeTab === "all" || activeTab === "leave") && (
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <div className="flex items-center gap-1.5 text-xs font-bold font-sans text-amber-800 uppercase">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>On Leave ({onLeave.length})</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-medium">
                Approved
              </span>
            </div>

            <div className="space-y-2">
              {onLeave.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-neutral-200 text-center text-xs text-neutral-400">
                  No staff on leave today.
                </div>
              ) : (
                onLeave.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-2.5 rounded border border-neutral-200 bg-white shadow-2xs hover:border-amber-300 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-neutral-900 truncate">
                        {item.user.name}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 font-medium border border-amber-200">
                        {item.leaveType}
                      </span>
                    </div>

                    <div className="text-[10px] text-neutral-500 mt-0.5">
                      {item.user.designation?.title} &bull; {item.user.product?.name || "General"}
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-neutral-100 text-xs text-neutral-600 italic truncate" title={item.reason}>
                      &ldquo;{item.reason}&rdquo;
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Column 4: Absent / Unaccounted */}
        {(activeTab === "all" || activeTab === "absent") && (
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-rose-200">
              <div className="flex items-center gap-1.5 text-xs font-bold font-sans text-rose-800 uppercase">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>Absent ({absent.length})</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 font-medium">
                Not Checked In
              </span>
            </div>

            <div className="space-y-2">
              {absent.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-emerald-200 bg-emerald-50/20 text-center text-xs text-emerald-700 font-medium">
                  ✓ All team members are present today!
                </div>
              ) : (
                absent.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-2.5 rounded border border-rose-200 bg-white shadow-2xs hover:border-rose-300 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-neutral-900 truncate">
                        {item.user.name}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 font-medium border border-rose-200">
                        Absent
                      </span>
                    </div>

                    <div className="text-[10px] text-neutral-500 mt-0.5">
                      ID: {item.user.employeeId} &bull; {item.user.designation?.title}
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                      <span>{item.user.product?.name || "General"}</span>
                      {item.user.phone && (
                        <a
                          href={`tel:${item.user.phone}`}
                          className="flex items-center gap-1 text-neutral-700 hover:text-neutral-900 font-medium"
                        >
                          <Phone className="w-3 h-3" />
                          <span>Call</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
