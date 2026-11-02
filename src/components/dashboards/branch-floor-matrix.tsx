"use client";

import React, { useState } from "react";
import {
  Clock,
  MapPin,
  Phone,
  Building2,
  Search,
  X,
} from "lucide-react";

interface BranchFloorMatrixProps {
  inOffice: any[];
  outOnDuty: any[];
  onLeave: any[];
  absent: any[];
  title?: string;
  subtitle?: string;
  badgeLabel?: string;
}

export function BranchFloorMatrix({
  inOffice,
  outOnDuty,
  onLeave,
  absent,
  title = "Today's Team Attendance",
  subtitle = "Live overview of employee presence and outdoor duty assignments",
  badgeLabel = "At Branch",
}: BranchFloorMatrixProps) {
  const [activeTab, setActiveTab] = useState<"all" | "office" | "od" | "leave" | "absent">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const formatTime = (d: string | Date | null) => {
    if (!d) return "--:--";
    return new Date(d).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const totalMembers = inOffice.length + outOnDuty.length + onLeave.length + absent.length;

  // Filter helper based on search query
  const filterItems = (list: any[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter((item) => {
      const u = item.user;
      return (
        (u?.name && u.name.toLowerCase().includes(q)) ||
        (u?.employeeId && u.employeeId.toLowerCase().includes(q)) ||
        (u?.designation?.title && u.designation.title.toLowerCase().includes(q)) ||
        (u?.branch?.name && u.branch.name.toLowerCase().includes(q)) ||
        (u?.product?.name && u.product.name.toLowerCase().includes(q)) ||
        (item.destination && item.destination.toLowerCase().includes(q)) ||
        (item.leaveType && item.leaveType.toLowerCase().includes(q))
      );
    });
  };

  const filteredInOffice = filterItems(inOffice);
  const filteredOutOnDuty = filterItems(outOnDuty);
  const filteredOnLeave = filterItems(onLeave);
  const filteredAbsent = filterItems(absent);

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-xs overflow-hidden">
      {/* Header & Filter Controls */}
      <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#F7F8FA] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#006837]" />
            <h2 className="text-xs font-bold text-[#111827] uppercase tracking-wider">
              {title}
            </h2>
          </div>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {subtitle}
          </p>
        </div>

        {/* Search Bar & Tab Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          {/* Quick Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search employee / ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-7 py-1.5 bg-white border border-[#E5E7EB] rounded-lg text-xs text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-1 focus:ring-[#006837] focus:border-[#006837] w-full sm:w-52 shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#111827]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Tab Controls */}
          <div className="flex items-center gap-1 bg-[#F1F3F5] p-1 rounded-xl text-xs overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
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
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "absent"
                  ? "bg-[#FEF2F2] font-bold text-[#DC2626] border border-[#FECACA] shadow-xs"
                  : "text-[#6B7280] hover:text-[#DC2626]"
              }`}
            >
              Absent ({absent.length})
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Grid View */}
      <div className="p-4 md:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 bg-[#F7F8FA]/40">
        {/* Column 1: In Office */}
        {(activeTab === "all" || activeTab === "office") && (
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#A9D8BC]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#006837] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#006837] animate-pulse" />
                <span>In Office ({filteredInOffice.length})</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] font-semibold border border-[#A9D8BC]">
                {badgeLabel}
              </span>
            </div>

            <div className="space-y-2">
              {filteredInOffice.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#E5E7EB] text-center text-xs text-[#6B7280] bg-white">
                  {searchQuery ? "No matching staff in office." : "No staff checked in yet."}
                </div>
              ) : (
                filteredInOffice.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-3 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:border-[#006837]/40 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#F1F3F5] border border-[#E5E7EB] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-[#374151]">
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
                        <div className="text-xs font-semibold text-[#111827] truncate">
                          {item.user.name}
                        </div>
                        <div className="text-[10px] text-[#6B7280] truncate">
                          {item.user.designation?.title || "Staff"}
                          {item.user.branch?.name ? (
                            <span> &bull; <span className="text-[#374151] font-medium">{item.user.branch.name}</span></span>
                          ) : item.user.product?.name ? (
                            <span> &bull; <span className="text-[#374151] font-medium">{item.user.product.name}</span></span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#F1F3F5] flex items-center justify-between text-xs text-[#6B7280]">
                      <div className="flex items-center gap-1 text-[#006837] font-semibold text-[11px]">
                        <Clock className="w-3 h-3 text-[#006837]" />
                        <span>In: {formatTime(item.punchInTime)}</span>
                      </div>
                      {item.punchOutTime && (
                        <div className="text-[#6B7280] text-[11px]">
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
            <div className="flex items-center justify-between pb-2 border-b border-[#BFDBFE]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2563EB] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                <span>Outdoor Duty ({filteredOutOnDuty.length})</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] font-semibold border border-[#BFDBFE]">
                In Field
              </span>
            </div>

            <div className="space-y-2">
              {filteredOutOnDuty.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#E5E7EB] text-center text-xs text-[#6B7280] bg-white">
                  {searchQuery ? "No matching staff on outdoor duty." : "No staff on field duty today."}
                </div>
              ) : (
                filteredOutOnDuty.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-3 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:border-[#2563EB]/40 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-[#2563EB]">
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
                        <div className="text-xs font-semibold text-[#111827] truncate">
                          {item.user.name}
                        </div>
                        <div className="text-[10px] text-[#6B7280] truncate">
                          {item.user.designation?.title || "Staff"}
                          {item.user.branch?.name ? (
                            <span> &bull; <span className="text-[#374151] font-medium">{item.user.branch.name}</span></span>
                          ) : item.user.product?.name ? (
                            <span> &bull; <span className="text-[#374151] font-medium">{item.user.product.name}</span></span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#F1F3F5] space-y-1 text-xs text-[#6B7280]">
                      <div className="flex items-center gap-1 text-[#374151] truncate text-[11px]" title={item.destination}>
                        <MapPin className="w-3 h-3 text-[#6B7280] shrink-0" />
                        <span className="truncate">{item.destination}</span>
                      </div>
                      <div className="flex items-center justify-between text-[#2563EB] font-medium text-[11px]">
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
            <div className="flex items-center justify-between pb-2 border-b border-[#FDE68A]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#B45309] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#B45309]" />
                <span>On Leave ({filteredOnLeave.length})</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] font-semibold border border-[#FDE68A]">
                Approved
              </span>
            </div>

            <div className="space-y-2">
              {filteredOnLeave.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#E5E7EB] text-center text-xs text-[#6B7280] bg-white">
                  {searchQuery ? "No matching staff on leave." : "No staff on leave today."}
                </div>
              ) : (
                filteredOnLeave.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-3 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:border-[#B45309]/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[#111827] truncate">
                        {item.user.name}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] font-semibold border border-[#FDE68A]">
                        {item.leaveType}
                      </span>
                    </div>

                    <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                      {item.user.designation?.title || "Staff"}
                      {item.user.branch?.name ? (
                        <span> &bull; <span className="text-[#374151] font-medium">{item.user.branch.name}</span></span>
                      ) : item.user.product?.name ? (
                        <span> &bull; <span className="text-[#374151] font-medium">{item.user.product.name}</span></span>
                      ) : null}
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#F1F3F5] text-xs text-[#6B7280] italic truncate" title={item.reason}>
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
            <div className="flex items-center justify-between pb-2 border-b border-[#FECACA]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#DC2626] uppercase">
                <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                <span>Absent ({filteredAbsent.length})</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626] font-semibold border border-[#FECACA]">
                Not Checked In
              </span>
            </div>

            <div className="space-y-2">
              {filteredAbsent.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#A9D8BC] bg-[#E8F4ED]/20 text-center text-xs text-[#006837] font-semibold">
                  ✓ All team members are present today!
                </div>
              ) : (
                filteredAbsent.map((item) => (
                  <div
                    key={item.user.id}
                    className="p-3 rounded-xl border border-[#FECACA] bg-white shadow-2xs hover:border-[#DC2626]/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-[#111827] truncate">
                        {item.user.name}
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626] font-semibold border border-[#FECACA]">
                        Absent
                      </span>
                    </div>

                    <div className="text-[10px] text-[#6B7280] mt-0.5 truncate">
                      ID: {item.user.employeeId} &bull; {item.user.designation?.title || "Staff"}
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#F1F3F5] flex items-center justify-between text-xs text-[#6B7280]">
                      <span className="truncate">
                        {item.user.branch?.name || item.user.product?.name || "General"}
                      </span>
                      {item.user.phone && (
                        <a
                          href={`tel:${item.user.phone}`}
                          className="flex items-center gap-1 text-[#006837] hover:underline font-semibold shrink-0 ml-2"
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
