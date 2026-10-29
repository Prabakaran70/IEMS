"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { RoleLevel, AttendanceType } from "@prisma/client";
import {
  Users,
  Search,
  Filter,
  Building2,
  Phone,
  Mail,
  CheckCircle2,
  Briefcase,
  CalendarCheck,
  XCircle,
  LayoutGrid,
  Table as TableIcon,
  ChevronDown,
  Clock,
  Shield,
  Layers,
} from "lucide-react";

export interface StaffMemberItem {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  phone: string | null;
  designation: {
    id: string;
    title: string;
    roleLevel: RoleLevel;
  };
  product: {
    id: string;
    name: string;
  } | null;
  branch?: {
    name: string;
    code: string;
  } | null;
  attendanceToday: {
    type: AttendanceType;
    punchInTime: string | null;
    punchOutTime: string | null;
  } | null;
  activeOD: {
    destination: string;
    purpose: string;
  } | null;
  activeLeave: {
    leaveType: string;
  } | null;
}

export interface BranchOptionItem {
  id: string;
  name: string;
  code: string;
  clusterName: string;
}

interface BranchTeamClientProps {
  currentBranch: {
    id: string;
    name: string;
    code: string;
    clusterName: string;
    managerName: string | null;
    managerEmail: string | null;
    managerPhone: string | null;
  } | null;
  branchesList: BranchOptionItem[];
  canSwitchBranch: boolean;
  staffList: StaffMemberItem[];
  productsList: string[];
  scopeType?: "BRANCH" | "DEPARTMENT";
  departmentInfo?: {
    id: string;
    name: string;
    headName: string | null;
  } | null;
}

export function BranchTeamClient({
  currentBranch,
  branchesList,
  canSwitchBranch,
  staffList,
  productsList,
  scopeType = "BRANCH",
  departmentInfo,
}: BranchTeamClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"GRID" | "TABLE">("GRID");

  // Format time helper
  const formatTime = (isoString?: string | null) => {
    if (!isoString) return "--:--";
    return new Date(isoString).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Branch selector handler
  const handleBranchChange = (branchId: string) => {
    router.push(`/branch/team?branchId=${branchId}`);
  };

  // Compute live statistics for this branch
  const stats = useMemo(() => {
    let present = 0;
    let field = 0;
    let onLeave = 0;

    for (const staff of staffList) {
      if (staff.attendanceToday) {
        if (staff.attendanceToday.type === AttendanceType.ON_DUTY) {
          field += 1;
        } else {
          present += 1;
        }
      } else if (staff.activeLeave) {
        onLeave += 1;
      }
    }

    const absent = Math.max(0, staffList.length - present - field - onLeave);
    return {
      total: staffList.length,
      present,
      field,
      onLeave,
      absent,
    };
  }, [staffList]);

  // Filter staff members
  const filteredStaff = useMemo(() => {
    return staffList.filter((staff) => {
      // Product Filter
      if (selectedProduct !== "ALL") {
        if (!staff.product || staff.product.name !== selectedProduct) {
          return false;
        }
      }

      // Status Filter
      if (selectedStatus === "PRESENT") {
        if (!staff.attendanceToday || staff.attendanceToday.type !== AttendanceType.REGULAR) {
          return false;
        }
      } else if (selectedStatus === "FIELD") {
        if (!staff.attendanceToday || staff.attendanceToday.type !== AttendanceType.ON_DUTY) {
          return false;
        }
      } else if (selectedStatus === "LEAVE") {
        if (!staff.activeLeave) return false;
      } else if (selectedStatus === "ABSENT") {
        if (staff.attendanceToday || staff.activeLeave) return false;
      }

      // Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = staff.name.toLowerCase().includes(q);
        const matchesEmpId = staff.employeeId.toLowerCase().includes(q);
        const matchesDesig = staff.designation.title.toLowerCase().includes(q);
        const matchesProd = staff.product?.name.toLowerCase().includes(q) || false;
        if (!matchesName && !matchesEmpId && !matchesDesig && !matchesProd) {
          return false;
        }
      }

      return true;
    });
  }, [staffList, selectedProduct, selectedStatus, searchQuery]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* 1. TOP HEADER & BRANCH SELECTOR */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#E8F4ED] text-[#006837] flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#111827]">
                {scopeType === "DEPARTMENT"
                  ? `${departmentInfo?.name || "Department"} Team Roster`
                  : currentBranch
                  ? currentBranch.name
                  : "Branch Team Roster"}
              </h1>
              <p className="text-xs text-[#6B7280] mt-0.5">
                {scopeType === "DEPARTMENT"
                  ? `Department: ${departmentInfo?.name || "Administration"} • Manager: ${departmentInfo?.headName || "Assigned"} • Live team roster & attendance`
                  : currentBranch
                  ? `Branch Code: ${currentBranch.code} • Region: ${currentBranch.clusterName} • Manager: ${currentBranch.managerName || "Unassigned"}`
                  : "Operational line of business allocations and live staff roster"}
              </p>
            </div>
          </div>
        </div>

        {/* Branch Selector (Visible to Super Admin & Cluster Managers in Branch mode) */}
        {scopeType === "BRANCH" && canSwitchBranch && branchesList.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#6B7280] whitespace-nowrap">
              Select Branch:
            </span>
            <div className="relative">
              <select
                value={currentBranch?.id || ""}
                onChange={(e) => handleBranchChange(e.target.value)}
                className="h-9 px-3 pr-8 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-xs font-semibold text-[#111827] focus:outline-hidden focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837] transition-all cursor-pointer"
              >
                {branchesList.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code}) &mdash; {b.clusterName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#6B7280] absolute right-2.5 top-2.5 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* 2. LIVE ATTENDANCE & TEAM SUMMARY METRICS */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {/* Total Staff */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-xs uppercase font-bold tracking-tight">Total Staff</span>
            <Users className="w-4 h-4 text-[#6B7280]" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-[#111827]">
            {stats.total}
          </div>
          <p className="text-[11px] text-[#6B7280] mt-0.5">
            {scopeType === "DEPARTMENT" ? "In department" : "Assigned to branch"}
          </p>
        </div>

        {/* In Office / Present */}
        <div className="bg-white border border-[#A9D8BC] rounded-xl p-3.5 shadow-xs bg-[#E8F4ED]/20">
          <div className="flex items-center justify-between text-[#006837]">
            <span className="text-xs uppercase font-bold tracking-tight">In Office</span>
            <CheckCircle2 className="w-4 h-4 text-[#006837]" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-[#006837]">
            {stats.present}
          </div>
          <p className="text-[11px] text-[#006837]/80 mt-0.5">Checked in at branch</p>
        </div>

        {/* Outdoor Duty */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-[#006837]">
            <span className="text-xs uppercase font-bold tracking-tight">Outdoor Duty</span>
            <Briefcase className="w-4 h-4 text-[#006837]" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-[#111827]">
            {stats.field}
          </div>
          <p className="text-[11px] text-[#6B7280] mt-0.5">Client visits & field</p>
        </div>

        {/* On Leave */}
        <div className="bg-white border border-[#FDEB84] rounded-xl p-3.5 shadow-xs bg-[#FFF9D9]/30">
          <div className="flex items-center justify-between text-[#7A6400]">
            <span className="text-xs uppercase font-bold tracking-tight">On Leave</span>
            <CalendarCheck className="w-4 h-4 text-[#7A6400]" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-[#7A6400]">
            {stats.onLeave}
          </div>
          <p className="text-[11px] text-[#7A6400]/80 mt-0.5">Approved leave today</p>
        </div>

        {/* Not Checked In */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-[#6B7280]">
            <span className="text-xs uppercase font-bold tracking-tight">Pending</span>
            <XCircle className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono text-[#DC2626]">
            {stats.absent}
          </div>
          <p className="text-[11px] text-[#6B7280] mt-0.5">Not yet punched in</p>
        </div>
      </div>

      {/* 3. SEARCH & FILTER TOOLBAR */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, employee ID, designation..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] placeholder-[#6B7280]/60 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837] transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-[#F7F8FA] text-xs font-semibold text-[#111827] focus:outline-hidden focus:ring-1 focus:ring-[#006837]"
            >
              <option value="ALL">All Statuses</option>
              <option value="PRESENT">In Office (Present)</option>
              <option value="FIELD">Outdoor Duty</option>
              <option value="LEAVE">On Leave</option>
              <option value="ABSENT">Not Checked In</option>
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center border border-[#E5E7EB] rounded-lg p-0.5 bg-[#F7F8FA]">
              <button
                type="button"
                onClick={() => setViewMode("GRID")}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === "GRID"
                    ? "bg-white text-[#006837] shadow-2xs font-bold"
                    : "text-[#6B7280] hover:text-[#111827]"
                }`}
                title="Grid View"
                aria-label="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === "TABLE"
                    ? "bg-white text-[#006837] shadow-2xs font-bold"
                    : "text-[#6B7280] hover:text-[#111827]"
                }`}
                title="Table View"
                aria-label="Table view"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Product / Line-of-Business Pills Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-[#E5E7EB]">
          <span className="text-[11px] font-bold text-[#6B7280] uppercase mr-1 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-[#006837]" />
            Products:
          </span>
          <button
            type="button"
            onClick={() => setSelectedProduct("ALL")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
              selectedProduct === "ALL"
                ? "bg-[#006837] text-white shadow-xs"
                : "bg-[#F7F8FA] text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB]"
            }`}
          >
            All Products ({staffList.length})
          </button>
          {productsList.map((prod) => {
            const count = staffList.filter((s) => s.product?.name === prod).length;
            const isSelected = selectedProduct === prod;
            return (
              <button
                key={prod}
                type="button"
                onClick={() => setSelectedProduct(prod)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                  isSelected
                    ? "bg-[#006837] text-white shadow-xs"
                    : "bg-[#F7F8FA] text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB]"
                }`}
              >
                {prod} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. ROSTER CONTENT VIEW */}
      {filteredStaff.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111827]">No Team Members Found</h3>
          <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto">
            {searchQuery || selectedProduct !== "ALL" || selectedStatus !== "ALL"
              ? "No staff members matched your current filter criteria. Try resetting filters."
              : scopeType === "DEPARTMENT"
              ? "No employees are currently assigned to this department."
              : "No employees are currently assigned to this branch."}
          </p>
        </div>
      ) : viewMode === "GRID" ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((staff) => {
            const isPresent = staff.attendanceToday?.type === AttendanceType.REGULAR;
            const isField = staff.attendanceToday?.type === AttendanceType.ON_DUTY;
            const isLeave = !!staff.activeLeave;
            const isAbsent = !staff.attendanceToday && !staff.activeLeave;

            return (
              <div
                key={staff.id}
                className="bg-white border border-[#E5E7EB] hover:border-[#006837]/40 rounded-xl p-4 shadow-xs transition-all space-y-3 flex flex-col justify-between"
              >
                <div>
                  {/* Card Header: Avatar, Name, Role */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-sm flex items-center justify-center shrink-0">
                        {staff.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#111827] leading-snug">
                          {staff.name}
                        </h4>
                        <span className="text-[10px] text-[#6B7280] font-mono">
                          {staff.employeeId}
                        </span>
                      </div>
                    </div>

                    {/* Product & Branch Pills */}
                    <div className="flex flex-col items-end gap-1">
                      {staff.branch && scopeType === "DEPARTMENT" && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F7F8FA] text-[#111827] font-semibold border border-[#E5E7EB] whitespace-nowrap">
                          {staff.branch.name}
                        </span>
                      )}
                      {staff.product ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] font-semibold border border-[#A9D8BC] whitespace-nowrap">
                          {staff.product.name}
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F7F8FA] text-[#6B7280] border border-[#E5E7EB] whitespace-nowrap">
                          Operations
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Designation */}
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#111827] font-medium">
                    <Shield className="w-3.5 h-3.5 text-[#006837]" />
                    <span>{staff.designation.title}</span>
                  </div>

                  {/* Contact Info */}
                  <div className="mt-2 text-xs text-[#6B7280] space-y-1">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                      <span className="truncate">{staff.email}</span>
                    </div>
                    {staff.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-[#6B7280]" />
                        <span className="font-mono">{staff.phone}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Status Footer Badge */}
                <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
                  {isPresent ? (
                    <div className="flex items-center gap-1.5 text-[#006837] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>In Office ({formatTime(staff.attendanceToday?.punchInTime)})</span>
                    </div>
                  ) : isField ? (
                    <div className="flex items-center gap-1.5 text-[#006837] font-semibold">
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>Outdoor ({staff.activeOD?.destination || "Field"})</span>
                    </div>
                  ) : isLeave ? (
                    <div className="flex items-center gap-1.5 text-[#7A6400] font-semibold">
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>On Leave ({staff.activeLeave?.leaveType})</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[#DC2626] font-semibold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Not Checked In</span>
                    </div>
                  )}

                  {staff.attendanceToday?.punchOutTime && (
                    <span className="text-[10px] text-[#6B7280] font-mono">
                      Out: {formatTime(staff.attendanceToday.punchOutTime)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Designation</th>
                  {scopeType === "DEPARTMENT" && <th className="py-3 px-4">Branch</th>}
                  <th className="py-3 px-4">Product Line</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Today&apos;s Status</th>
                  <th className="py-3 px-4 text-right">Check-In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredStaff.map((staff) => {
                  const isPresent = staff.attendanceToday?.type === AttendanceType.REGULAR;
                  const isField = staff.attendanceToday?.type === AttendanceType.ON_DUTY;
                  const isLeave = !!staff.activeLeave;

                  return (
                    <tr key={staff.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#111827]">{staff.name}</div>
                        <div className="text-[10px] text-[#6B7280] font-mono">{staff.employeeId}</div>
                      </td>
                      <td className="py-3 px-4 text-[#111827] font-medium">
                        {staff.designation.title}
                      </td>
                      {scopeType === "DEPARTMENT" && (
                        <td className="py-3 px-4 text-[#111827] font-medium">
                          {staff.branch?.name || "Head Office"}
                        </td>
                      )}
                      <td className="py-3 px-4">
                        {staff.product ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] font-semibold border border-[#A9D8BC]">
                            {staff.product.name}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#6B7280]">Operations</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#6B7280]">
                        <div>{staff.email}</div>
                        {staff.phone && <div className="text-[10px] font-mono">{staff.phone}</div>}
                      </td>
                      <td className="py-3 px-4">
                        {isPresent ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006837] bg-[#E8F4ED] px-2 py-0.5 rounded-full border border-[#A9D8BC]">
                            <CheckCircle2 className="w-3 h-3" /> In Office
                          </span>
                        ) : isField ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#006837] bg-[#E8F4ED] px-2 py-0.5 rounded-full border border-[#A9D8BC]">
                            <Briefcase className="w-3 h-3" /> Outdoor Duty
                          </span>
                        ) : isLeave ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7A6400] bg-[#FFF9D9] px-2 py-0.5 rounded-full border border-[#FDEB84]">
                            <CalendarCheck className="w-3 h-3" /> On Leave ({staff.activeLeave?.leaveType})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DC2626] bg-[#FEF2F2] px-2 py-0.5 rounded-full border border-[#FECACA]">
                            <XCircle className="w-3 h-3" /> Not Checked In
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[11px] text-[#111827]">
                        {formatTime(staff.attendanceToday?.punchInTime)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
