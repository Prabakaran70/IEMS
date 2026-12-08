"use client";

import React, { useState, useTransition, useMemo } from "react";
import {
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Search,
  CheckCircle2,
  Printer,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertCircle,
  X,
} from "lucide-react";
import {
  exportPayrollCsvAction,
  getPayrollReportData,
  PayrollEmployeeExtraSummary,
  PayrollReportRow,
  ReportFilterInput,
  ReportSummaryStats,
  DatePreset,
} from "@/actions/reports";
import { formatDurationMinutes } from "@/lib/attendance-time";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { ResponsiveDateInput } from "@/components/ui/responsive-date-input";
import { COMPANY_TIME_ZONE } from "@/lib/leave-approval-utils";

interface ReportsClientProps {
  user: { name?: string | null };
  canExport: boolean;
  departments: { id: string; name: string; code: string }[];
  employees: { id: string; employeeId: string; name: string; departmentId: string | null }[];
  initialRows: PayrollReportRow[];
  initialSummary?: ReportSummaryStats;
  initialEmployeeExtraSummaries?: PayrollEmployeeExtraSummary[];
}

const DATE_PRESET_OPTIONS: DatePreset[] = [
  "Today",
  "Yesterday",
  "This Week",
  "This Month",
  "Last Month",
  "Custom",
];

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Status" },
  { value: "PRESENT", label: "Present" },
  { value: "ABSENT", label: "Absent" },
  { value: "ON_LEAVE", label: "On Leave" },
  { value: "HALF_DAY", label: "Half Day" },
  { value: "LATE", label: "Late" },
  { value: "ON_DUTY", label: "On Duty" },
];

export function ReportsClient({
  user,
  canExport,
  departments,
  employees,
  initialRows,
  initialSummary,
  initialEmployeeExtraSummaries = [],
}: ReportsClientProps) {
  const [rows, setRows] = useState<PayrollReportRow[]>(initialRows);
  const [employeeExtraSummaries, setEmployeeExtraSummaries] = useState<
    PayrollEmployeeExtraSummary[]
  >(initialEmployeeExtraSummaries);
  const [summary, setSummary] = useState<ReportSummaryStats>(
    initialSummary || {
      totalRecords: initialRows.length,
      totalPresent: initialRows.filter((r) => r.status === "PRESENT").length,
      totalLate: initialRows.filter((r) => r.status === "LATE").length,
      totalHalfDay: initialRows.filter((r) => r.status === "HALF_DAY").length,
      totalAbsent: initialRows.filter((r) => r.status === "ABSENT").length,
      totalOnLeave: initialRows.filter((r) => r.status === "ON_LEAVE").length,
    }
  );

  const [isPending, startTransition] = useTransition();
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Table quick search (client-side text filter on the current table results)
  const [tableSearch, setTableSearch] = useState("");

  // Default date ranges for Custom picker
  const now = new Date();
  const todayParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: COMPANY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const defaultEndDate = `${todayParts.find((part) => part.type === "year")?.value}-${todayParts.find((part) => part.type === "month")?.value}-${todayParts.find((part) => part.type === "day")?.value}`;
  const defaultStartDate = `${defaultEndDate.slice(0, 7)}-01`;

  // Active filter state
  const [filters, setFilters] = useState<ReportFilterInput>({
    datePreset: "This Month",
    startDate: defaultStartDate,
    endDate: defaultEndDate,
    departmentId: "",
    employeeName: "",
    employeeId: "",
    status: "ALL",
    clusterId: "",
    branchId: "",
    productId: "",
  });

  // Track applied filter labels for user-facing active filter pills
  const [appliedFilters, setAppliedFilters] = useState<ReportFilterInput>(filters);

  // Filter employees dropdown/autocomplete based on selected department
  const filteredEmployeeSuggestions = useMemo(() => {
    if (!filters.departmentId) return employees;
    return employees.filter((e) => e.departmentId === filters.departmentId);
  }, [employees, filters.departmentId]);

  // Handle single filter changes
  const handleFilterChange = (key: keyof ReportFilterInput, value: string) => {
    setFilters((prev) => {
      const updated = { ...prev, [key]: value };
      if (key === "departmentId") {
        // If department changes and selected employee doesn't belong to it, reset employee
        if (value && prev.employeeName) {
          const emp = employees.find((e) => e.name === prev.employeeName);
          if (emp && emp.departmentId && emp.departmentId !== value) {
            updated.employeeName = "";
          }
        }
      }
      return updated;
    });
  };

  // Apply filters (executes database query via server action)
  const handleApplyFilters = () => {
    if (filters.datePreset === "Custom") {
      if (!filters.startDate || !filters.endDate) {
        setErrorMessage("Please select both a Start Date and End Date for the custom range.");
        return;
      }
      if (filters.startDate > filters.endDate) {
        setErrorMessage("Start Date cannot be after End Date.");
        return;
      }
    }

    setErrorMessage(null);
    setExportMessage(null);

    startTransition(async () => {
      const res = await getPayrollReportData(filters);
      if (res.success && res.rows) {
        setRows(res.rows);
        if (res.summary) {
          setSummary(res.summary);
        }
        setEmployeeExtraSummaries(res.employeeExtraSummaries || []);
        setAppliedFilters(filters);
        setCurrentPage(1);
      } else {
        setErrorMessage(res.error || "Failed to load attendance report data");
      }
    });
  };

  // Reset filters to default state
  const handleResetFilters = () => {
    const defaultFilters: ReportFilterInput = {
      datePreset: "This Month",
      startDate: defaultStartDate,
      endDate: defaultEndDate,
      departmentId: "",
      employeeName: "",
      employeeId: "",
      status: "ALL",
      clusterId: "",
      branchId: "",
      productId: "",
    };

    setFilters(defaultFilters);
    setErrorMessage(null);
    setExportMessage(null);
    setTableSearch("");

    startTransition(async () => {
      const res = await getPayrollReportData(defaultFilters);
      if (res.success && res.rows) {
        setRows(res.rows);
        if (res.summary) {
          setSummary(res.summary);
        }
        setEmployeeExtraSummaries(res.employeeExtraSummaries || []);
        setAppliedFilters(defaultFilters);
        setCurrentPage(1);
      }
    });
  };

  // Export filtered attendance records to Excel / CSV
  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      setExportMessage(null);
      setErrorMessage(null);

      const res = await exportPayrollCsvAction({
        ...appliedFilters,
        searchTerm: tableSearch,
      });

      if (!res.success || !res.csvData) {
        setErrorMessage(res.error || "Failed to generate CSV export");
        return;
      }

      const blob = new Blob([res.csvData], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", res.filename || `attendance-report.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportMessage(`Successfully exported ${res.recordCount} attendance records to Excel.`);
      setTimeout(() => setExportMessage(null), 5000);
    } catch (err: unknown) {
      setErrorMessage(
        "Export failed: " + (err instanceof Error ? err.message : "Unknown error")
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Download PDF / Print Formatted Report
  const handleDownloadPdf = () => {
    window.print();
  };

  // Apply table quick search across current filtered rows
  const displayedRows = useMemo(() => {
    if (!tableSearch.trim()) return rows;
    const q = tableSearch.toLowerCase().trim();
    return rows.filter((r) => {
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.date.includes(q) ||
        r.status.toLowerCase().includes(q) ||
        r.branch.toLowerCase().includes(q)
      );
    });
  }, [rows, tableSearch]);
  const displayedSummary = useMemo<ReportSummaryStats>(() => {
    if (!tableSearch.trim()) return summary;
    const totalExtraMinutes = displayedRows.reduce(
      (sum, row) => sum + (row.extraMinutes || 0),
      0
    );
    return {
      totalRecords: displayedRows.length,
      totalPresent: displayedRows.filter((row) => row.status === "PRESENT").length,
      totalLate: displayedRows.filter((row) => row.status === "LATE").length,
      totalHalfDay: displayedRows.filter((row) => row.status === "HALF_DAY").length,
      totalAbsent: displayedRows.filter((row) => row.status === "ABSENT").length,
      totalOnLeave: displayedRows.filter((row) => row.status === "ON_LEAVE").length,
      totalExtraMinutes,
      totalExtraFormatted: formatDurationMinutes(totalExtraMinutes),
    };
  }, [displayedRows, summary, tableSearch]);

  const displayedEmployeeExtraSummaries = useMemo<PayrollEmployeeExtraSummary[]>(() => {
    if (!tableSearch.trim() && employeeExtraSummaries.length > 0) {
      return employeeExtraSummaries;
    }
    const byEmployee = new Map<
      string,
      { employeeId: string; employeeName: string; department: string; totalExtraMinutes: number }
    >();
    for (const row of displayedRows) {
      const existing = byEmployee.get(row.employeeId);
      if (existing) {
        existing.totalExtraMinutes += row.extraMinutes || 0;
      } else {
        byEmployee.set(row.employeeId, {
          employeeId: row.employeeId,
          employeeName: row.employeeName,
          department: row.department,
          totalExtraMinutes: row.extraMinutes || 0,
        });
      }
    }
    return Array.from(byEmployee.values())
      .map((item) => ({
        ...item,
        totalExtra: formatDurationMinutes(item.totalExtraMinutes),
      }))
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }, [displayedRows, employeeExtraSummaries, tableSearch]);

  // Paginated rows for table view
  const totalPages = Math.max(1, Math.ceil(displayedRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return displayedRows.slice(start, start + pageSize);
  }, [displayedRows, currentPage, pageSize]);

  // Calculate active filter count for badge
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.departmentId) count++;
    if (appliedFilters.employeeName) count++;
    if (appliedFilters.employeeId) count++;
    if (appliedFilters.status && appliedFilters.status !== "ALL") count++;
    if (appliedFilters.datePreset && appliedFilters.datePreset !== "This Month") count++;
    if (appliedFilters.branchId) count++;
    if (appliedFilters.productId) count++;
    return count;
  }, [appliedFilters]);

  // Status badge styling helper
  const renderStatusBadge = (status: string) => {
    switch (status.toUpperCase()) {
      case "PRESENT":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary-50 text-[#16A34A] border border-[#86EFAC]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            Present
          </span>
        );
      case "ABSENT":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
            Absent
          </span>
        );
      case "ON_LEAVE":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-semantic-info border border-[#BFDBFE]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3B82F6]" />
            On Leave
          </span>
        );
      case "LATE":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
            <span className="w-1.5 h-1.5 rounded-full bg-semantic-warning" />
            Late
          </span>
        );
      case "HALF_DAY":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FDF2F8] text-[#DB2777] border border-[#FBCFE8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EC4899]" />
            Half Day
          </span>
        );
      case "ON_DUTY":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F0FDF4] text-[#059669] border border-[#A7F3D0]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            On Duty
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-300">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto print:max-w-none print:m-0 print:p-0">
      {/* 1. Header with Page Title & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-200 print:border-b-2 print:border-black">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-neutral-900 font-sans">
              Attendance Report
            </h1>
            {activeFiltersCount > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-200">
                {activeFiltersCount} Filter{activeFiltersCount > 1 ? "s" : ""} Applied
              </span>
            )}
          </div>
          <p className="text-xs md:text-sm text-neutral-500 font-sans mt-0.5">
            Search, filter, view, and export detailed employee attendance records
          </p>
        </div>

        {/* Action Buttons: Export Excel & Download PDF */}
        {canExport && (
        <div className="flex items-center gap-2.5 flex-wrap print:hidden">
          {/* Export Excel Button */}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExporting || isPending}
            className="flex items-center gap-2 px-3.5 py-2 bg-primary-700 hover:bg-[#00522E] disabled:bg-neutral-400 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer focus:ring-2 focus:ring-green-400"
            title="Download Excel / CSV of filtered records"
          >
            {isExporting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-green-400" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 text-green-400" />
            )}
            <span>Export Excel</span>
          </button>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isPending}
            className="flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-neutral-50 text-neutral-700 border border-neutral-300 text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer focus:ring-2 focus:ring-primary-700"
            title="Download PDF or Print Report"
          >
            <Printer className="w-4 h-4 text-primary-700" />
            <span>Download PDF</span>
          </button>
        </div>
        )}
      </div>

      {/* 2. Notifications & Alerts */}
      {exportMessage && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-sans animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{exportMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center justify-between p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-sans animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Summary Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 print:grid-cols-6">
        {/* Total Records */}
        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-medium text-neutral-500 block">Total Records</span>
          <span className="text-lg md:text-xl font-bold font-mono text-neutral-900 mt-0.5 block">
            {displayedSummary.totalRecords.toLocaleString()}
          </span>
        </div>

        {/* Present */}
        <div className="bg-primary-50/50 border border-[#86EFAC]/60 rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-[#16A34A] block">Present</span>
          <span className="text-lg md:text-xl font-bold font-mono text-[#16A34A] mt-0.5 block">
            {displayedSummary.totalPresent.toLocaleString()}
          </span>
        </div>

        {/* Late */}
        <div className="bg-[#FFFBEB]/70 border border-[#FDE68A] rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-[#B45309] block">Late</span>
          <span className="text-lg md:text-xl font-bold font-mono text-[#B45309] mt-0.5 block">
            {displayedSummary.totalLate.toLocaleString()}
          </span>
        </div>

        {/* Half Day */}
        <div className="bg-[#FDF2F8]/70 border border-[#FBCFE8] rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-[#DB2777] block">Half Day</span>
          <span className="text-lg md:text-xl font-bold font-mono text-[#DB2777] mt-0.5 block">
            {displayedSummary.totalHalfDay.toLocaleString()}
          </span>
        </div>

        {/* Absent */}
        <div className="bg-[#FEF3C7]/60 border border-[#FDE68A] rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-[#D97706] block">Absent</span>
          <span className="text-lg md:text-xl font-bold font-mono text-[#D97706] mt-0.5 block">
            {displayedSummary.totalAbsent.toLocaleString()}
          </span>
        </div>

        {/* On Leave */}
        <div className="bg-[#EFF6FF]/60 border border-[#BFDBFE] rounded-xl p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-semantic-info block">On Leave</span>
          <span className="text-lg md:text-xl font-bold font-mono text-semantic-info mt-0.5 block">
            {displayedSummary.totalOnLeave.toLocaleString()}
          </span>
        </div>
      </div>

      {/* 4. Filter Ribbon Card (Hidden during print) */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-3 mb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2 text-xs font-bold text-neutral-800 uppercase tracking-wider font-sans">
            <Filter className="w-3.5 h-3.5 text-primary-700" />
            <span>Customizable Report Filters</span>
          </div>

          <div className="text-xs text-neutral-500 font-sans">
            Matching records: <strong className="text-neutral-900 font-semibold">{displayedRows.length}</strong>
          </div>
        </div>

        {/* Filter Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {/* A. Department Filter */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Department
            </label>
            <div className="relative">
                <ResponsiveSelect
                  label="Department"
                value={filters.departmentId || ""}
                onChange={(e) => handleFilterChange("departmentId", e.target.value)}
                className="w-full h-9 px-2.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
              >
                <option value="">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
            </ResponsiveSelect>
          </div>
        </div>

        {/* B. Employee Name Filter */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Employee Name
          </label>
          <div className="relative">
            <input
              type="text"
              list="employee-names-list"
              placeholder="Search or enter name..."
              value={filters.employeeName || ""}
              onChange={(e) => handleFilterChange("employeeName", e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
            />
            <datalist id="employee-names-list">
              {filteredEmployeeSuggestions.map((emp) => (
                <option key={emp.id} value={emp.name}>
                  {emp.name} ({emp.employeeId})
                </option>
              ))}
            </datalist>
          </div>
        </div>

        {/* C. Employee ID Filter */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Employee ID
          </label>
          <div className="relative">
            <input
              type="text"
              list="employee-ids-list"
              placeholder="e.g. RAA-C001, EMP-102"
              value={filters.employeeId || ""}
              onChange={(e) => handleFilterChange("employeeId", e.target.value)}
              className="w-full h-9 px-2.5 text-xs font-mono border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
            />
            <datalist id="employee-ids-list">
              {filteredEmployeeSuggestions.map((emp) => (
                <option key={emp.id} value={emp.employeeId}>
                  {emp.employeeId} - {emp.name}
                </option>
              ))}
            </datalist>
          </div>
        </div>

        {/* D. Date Filter Preset */}
        <div>
          <label className="block text-xs font-semibold text-neutral-700 mb-1">
            Date Period
          </label>
            <ResponsiveSelect
                label="Date Period"
            value={filters.datePreset || "This Month"}
            onChange={(e) => handleFilterChange("datePreset", e.target.value)}
            className="w-full h-9 px-2.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
          >
            {DATE_PRESET_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
        </ResponsiveSelect>
      </div>

      {/* E. Attendance Status Filter */}
      <div>
        <label className="block text-xs font-semibold text-neutral-700 mb-1">
          Attendance Status
        </label>
          <ResponsiveSelect
                label="Attendance Status"
          value={filters.status || "ALL"}
          onChange={(e) => handleFilterChange("status", e.target.value)}
          className="w-full h-9 px-2.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
      </ResponsiveSelect>
    </div>
          </div >

    {/* Custom Date Range Pickers (shown when "Custom" is selected) */ }
  {
    filters.datePreset === "Custom" && (
      <div className="mt-3 pt-3 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-neutral-50/60 p-3 rounded-lg animate-in fade-in">
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            Start Date
          </label>
                <ResponsiveDateInput
            label="Start Date"
            max={filters.endDate || undefined}
            value={filters.startDate || ""}
            onChange={(e) => handleFilterChange("startDate", e.target.value)}
            className="w-full h-8 px-2.5 text-xs border border-neutral-300 rounded-md bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-600 mb-1">
            End Date
          </label>
                <ResponsiveDateInput
            label="End Date"
            min={filters.startDate || undefined}
            value={filters.endDate || ""}
            onChange={(e) => handleFilterChange("endDate", e.target.value)}
            className="w-full h-8 px-2.5 text-xs border border-neutral-300 rounded-md bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700"
          />
        </div>
      </div>
    )
  }

  {/* Filter Action Buttons */ }
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4 pt-3 border-t border-neutral-100">
    {/* Active filter badges */}
    <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-neutral-500">
      <span className="font-semibold text-neutral-700">Applied:</span>
      <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
        Period: {appliedFilters.datePreset || "This Month"}
      </span>
      {appliedFilters.departmentId && (
        <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-semibold">
          Dept: {departments.find((d) => d.id === appliedFilters.departmentId)?.name || appliedFilters.departmentId}
        </span>
      )}
      {appliedFilters.employeeName && (
        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
          Name: {appliedFilters.employeeName}
        </span>
      )}
      {appliedFilters.employeeId && (
        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-semibold">
          ID: {appliedFilters.employeeId}
        </span>
      )}
      {appliedFilters.status && appliedFilters.status !== "ALL" && (
        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold">
          Status: {STATUS_OPTIONS.find((s) => s.value === appliedFilters.status)?.label || appliedFilters.status}
        </span>
      )}
    </div>

    {/* Action buttons */}
    <div className="flex items-center gap-2 self-end sm:self-auto">
      {/* Reset Filters */}
      <button
        type="button"
        onClick={handleResetFilters}
        disabled={isPending}
        className="flex items-center gap-1.5 px-3 py-1.5 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 text-xs font-semibold rounded-lg border border-neutral-300 transition-colors cursor-pointer"
        title="Clear all filters"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Reset Filters</span>
      </button>

      {/* Apply Filters */}
      <button
        type="button"
        onClick={handleApplyFilters}
        disabled={isPending}
        className="flex items-center gap-1.5 px-4 py-1.5 bg-primary-700 hover:bg-[#00522E] text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors cursor-pointer"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`} />
        <span>{isPending ? "Applying..." : "Apply Filters"}</span>
      </button>
    </div>
  </div>
        </div >

    {/* 5. Attendance Report Table Card */ }
    < div className = "bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden" >
      {/* Table Toolbar */ }
      < div className = "px-4 py-3 border-b border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden" >
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-primary-700" />
          <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider font-sans">
            Attendance Records Table
          </span>
        </div>

  {/* Quick Table Search */ }
  <div className="relative w-full sm:w-72">
    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
    <input
      type="text"
      placeholder="Search in results (name, ID, dept)..."
      value={tableSearch}
      onChange={(e) => {
        setTableSearch(e.target.value);
        setCurrentPage(1);
      }}
      className="w-full h-8 pl-8 pr-3 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-primary-700 font-sans"
    />
  </div>
          </div >

    {/* Printable Header (Visible only when printing) */ }
    < div className = "hidden print:block p-4 border-b border-neutral-300" >
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-neutral-900">RupeeApex IEMS – Attendance Report</h2>
          <p className="text-xs text-neutral-600">
            Period: {appliedFilters.datePreset || "This Month"} &bull; Generated by: {user.name} &bull; Date: {new Date().toLocaleDateString("en-GB", { timeZone: COMPANY_TIME_ZONE })}
          </p>
        </div>
        <div className="text-right text-xs text-neutral-600">
          Total Records: {displayedRows.length}
        </div>
      </div>
          </div >

    {/* 12-Column Enterprise Table */ }
    < div className = "overflow-x-auto" >
      <table className="w-full min-w-250 text-left border-collapse text-xs">
        <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-700 font-sans text-[11px] uppercase tracking-wider">
          <tr>
            <th className="py-2.5 px-3 font-bold w-12 text-center">S.No</th>
            <th className="py-2.5 px-3 font-bold">Employee ID</th>
            <th className="py-2.5 px-3 font-bold">Employee Name</th>
            <th className="py-2.5 px-3 font-bold">Department</th>
            <th className="py-2.5 px-3 font-bold">Designation</th>
            <th className="py-2.5 px-3 font-bold">Date</th>
            <th className="py-2.5 px-3 font-bold">Check-in</th>
            <th className="py-2.5 px-3 font-bold">Late</th>
            <th className="py-2.5 px-3 font-bold">Check-out</th>
            <th className="py-2.5 px-3 font-bold">Extra</th>
            <th className="py-2.5 px-3 font-bold">Working Hours</th>
            <th className="py-2.5 px-3 font-bold text-center">Attendance Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200 font-sans print:hidden">
          {paginatedRows.length === 0 ? (
            <tr>
              <td colSpan={12} className="py-14 text-center text-neutral-500 font-sans text-xs">
                <div className="flex flex-col items-center justify-center gap-1.5">
                  <Search className="w-6 h-6 text-neutral-300" />
                  <p className="font-semibold text-neutral-800">No attendance records found</p>
                  <p className="text-[11px] text-neutral-500">
                    Try adjusting your search criteria, date period, or department filters.
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            paginatedRows.map((row, idx) => (
              <tr key={row.id} className="hover:bg-neutral-50/80 transition-colors">
                {/* 1. S.No */}
                <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-500 text-center font-semibold">
                  {(currentPage - 1) * pageSize + idx + 1}
                </td>

                {/* 2. Employee ID */}
                <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-neutral-900 whitespace-nowrap">
                  {row.employeeId}
                </td>

                {/* 3. Employee Name */}
                <td className="py-2.5 px-3 font-semibold text-neutral-900 whitespace-nowrap">
                  {row.employeeName}
                </td>

                {/* 4. Department */}
                <td className="py-2.5 px-3 text-neutral-700 whitespace-nowrap">
                  <span className="inline-block px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 font-medium text-[11px]">
                    {row.department}
                  </span>
                </td>

                {/* 5. Designation */}
                <td className="py-2.5 px-3 text-neutral-600 text-[11px] whitespace-nowrap">
                  {row.designation}
                </td>

                {/* 6. Date */}
                <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                  {row.date}
                </td>

                {/* 7. Check-in */}
                <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                  {row.punchInTime}
                </td>

                {/* 8. Late */}
                <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${row.lateMinutes > 0 ? "font-semibold text-[#B45309]" : "text-neutral-500"}`}>
                  {row.lateDuration}
                </td>

                {/* 9. Check-out */}
                <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                  {row.punchOutTime}
                </td>

                {/* 10. Extra */}
                <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${row.extraMinutes > 0 ? "font-semibold text-primary-700" : "text-neutral-500"}`}>
                  {row.extraDuration}
                </td>

                {/* 11. Working Hours */}
                <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-neutral-900 whitespace-nowrap">
                  {row.hoursWorked}
                </td>

                {/* 12. Attendance Status */}
                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                  {renderStatusBadge(row.status)}
                </td>
              </tr>
            ))
          )}
        </tbody>
        <tbody className="hidden print:table-row-group divide-y divide-neutral-200 font-sans">
          {displayedRows.map((row, idx) => (
            <tr key={row.id}>
              <td className="py-2.5 px-3 font-mono text-[11px] text-center">{idx + 1}</td>
              <td className="py-2.5 px-3 font-mono text-[11px]">{row.employeeId}</td>
              <td className="py-2.5 px-3">{row.employeeName}</td>
              <td className="py-2.5 px-3">{row.department}</td>
              <td className="py-2.5 px-3">{row.designation}</td>
              <td className="py-2.5 px-3">{row.date}</td>
              <td className="py-2.5 px-3">{row.punchInTime}</td>
              <td className="py-2.5 px-3">{row.lateDuration}</td>
              <td className="py-2.5 px-3">{row.punchOutTime}</td>
              <td className="py-2.5 px-3">{row.extraDuration}</td>
              <td className="py-2.5 px-3">{row.hoursWorked}</td>
              <td className="py-2.5 px-3 text-center">{renderStatusBadge(row.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
          </div >

    {/* 6. Pagination Footer (Hidden during print) */ }
    < div className = "px-4 py-3 border-t border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs font-sans text-neutral-600 print:hidden" >
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <span>
          Showing{" "}
          <strong className="text-neutral-900 font-semibold">
            {displayedRows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
          </strong>{" "}
          to{" "}
          <strong className="text-neutral-900 font-semibold">
            {Math.min(currentPage * pageSize, displayedRows.length)}
          </strong>{" "}
          of{" "}
          <strong className="text-neutral-900 font-semibold">
            {displayedRows.length}
          </strong>{" "}
          records
        </span>

        {/* Page size selector */}
        <div className="flex items-center gap-1.5 ml-2">
          <span className="text-neutral-500">Rows:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="h-7 px-2 border border-neutral-300 rounded bg-white text-xs font-semibold"
          >
            {[15, 25, 50, 100].map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
        </div>
      </div>

  {/* Page navigation controls */ }
  <div className="flex items-center gap-1 self-end sm:self-auto">
    <button
      type="button"
      onClick={() => setCurrentPage(1)}
      disabled={currentPage <= 1}
      className="p-1.5 rounded border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
      title="First Page"
    >
      <ChevronsLeft className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
      disabled={currentPage <= 1}
      className="p-1.5 rounded border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
      title="Previous Page"
    >
      <ChevronLeft className="w-3.5 h-3.5" />
    </button>

    <span className="px-2 text-xs font-semibold text-neutral-800">
      Page {currentPage} of {totalPages}
    </span>

    <button
      type="button"
      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
      disabled={currentPage >= totalPages}
      className="p-1.5 rounded border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
      title="Next Page"
    >
      <ChevronRight className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      onClick={() => setCurrentPage(totalPages)}
      disabled={currentPage >= totalPages}
      className="p-1.5 rounded border border-neutral-300 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed"
      title="Last Page"
    >
      <ChevronsRight className="w-3.5 h-3.5" />
    </button>
  </div>
            </div >
          </div >

    {/* 7. Payroll Extra Time Breakdown (Aggregated per Employee for Selected Period) */ }
    {displayedEmployeeExtraSummaries.length > 0 && (
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-primary-700" />
            <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider font-sans">
              Payroll Extra Summary ({appliedFilters.datePreset || "This Month"})
            </span>
          </div>
          <span className="text-xs font-mono text-neutral-600">
            Total Extra:{" "}
            <strong className="text-primary-700 font-bold">
              {displayedSummary.totalExtraFormatted || "0 mins"}
            </strong>
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-700 font-sans text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-2 px-3 font-bold w-12 text-center">S.No</th>
                <th className="py-2 px-3 font-bold">Employee ID</th>
                <th className="py-2 px-3 font-bold">Employee Name</th>
                <th className="py-2 px-3 font-bold">Department</th>
                <th className="py-2 px-3 font-bold text-right">Extra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 font-sans">
              {displayedEmployeeExtraSummaries.map((item, idx) => (
                <tr key={item.employeeId} className="hover:bg-neutral-50/80 transition-colors">
                  <td className="py-2 px-3 font-mono text-[11px] text-neutral-500 text-center font-semibold">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-semibold text-neutral-900 whitespace-nowrap">
                    {item.employeeId}
                  </td>
                  <td className="py-2 px-3 font-semibold text-neutral-900 whitespace-nowrap">
                    {item.employeeName}
                  </td>
                  <td className="py-2 px-3 text-neutral-700 whitespace-nowrap">
                    {item.department}
                  </td>
                  <td className={`py-2 px-3 font-mono text-[11px] text-right whitespace-nowrap ${item.totalExtraMinutes > 0 ? "font-bold text-primary-700" : "text-neutral-500"}`}>
                    {item.totalExtra}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
        </div >
        );
}
