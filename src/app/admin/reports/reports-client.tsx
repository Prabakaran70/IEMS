"use client";

import React, { useState, useTransition } from "react";
import {
  FileSpreadsheet,
  Download,
  Filter,
  RefreshCw,
  Calendar,
  Building,
  GitBranch,
  Layers,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import {
  exportPayrollCsvAction,
  getPayrollReportData,
  PayrollReportRow,
  ReportFilterInput,
} from "@/actions/reports";

interface ReportsClientProps {
  user: any;
  clusters: { id: string; name: string }[];
  branches: { id: string; name: string; code: string; clusterId: string | null }[];
  products: { id: string; name: string }[];
  initialRows: PayrollReportRow[];
}

export function ReportsClient({
  user,
  clusters,
  branches,
  products,
  initialRows,
}: ReportsClientProps) {
  const [rows, setRows] = useState<PayrollReportRow[]>(initialRows);
  const [isPending, startTransition] = useTransition();
  const [isExporting, setIsExporting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  // Filter state
  const now = new Date();
  const defaultStartDate = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split("T")[0];
  const defaultEndDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    .toISOString()
    .split("T")[0];

  const [filters, setFilters] = useState<ReportFilterInput>({
    startDate: defaultStartDate,
    endDate: defaultEndDate,
    clusterId: "",
    branchId: "",
    productId: "",
  });

  // Filter branches based on selected cluster
  const filteredBranches = filters.clusterId
    ? branches.filter((b) => b.clusterId === filters.clusterId)
    : branches;

  const handleFilterChange = (key: keyof ReportFilterInput, value: string) => {
    setFilters((prev) => {
      const updated = { ...prev, [key]: value };
      if (key === "clusterId") {
        // Reset branch when cluster changes
        updated.branchId = "";
      }
      return updated;
    });
  };

  const handleApplyFilters = () => {
    startTransition(async () => {
      setExportMessage(null);
      const res = await getPayrollReportData(filters);
      if (res.success && res.rows) {
        setRows(res.rows);
      } else {
        alert(res.error || "Failed to load report data");
      }
    });
  };

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      setExportMessage(null);
      const res = await exportPayrollCsvAction(filters);

      if (!res.success || !res.csvData) {
        alert(res.error || "Failed to generate CSV export");
        return;
      }

      // Create download blob
      const blob = new Blob([res.csvData], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", res.filename || `payroll-report.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportMessage(`Successfully exported ${res.recordCount} attendance records to CSV.`);
      setTimeout(() => setExportMessage(null), 5000);
    } catch (err: any) {
      alert("Export failed: " + (err?.message || "Unknown error"));
    } finally {
      setIsExporting(false);
    }
  };

  // Search filter
  const displayedRows = rows.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.employeeName.toLowerCase().includes(q) ||
      r.employeeId.toLowerCase().includes(q) ||
      r.branch.toLowerCase().includes(q) ||
      r.product.toLowerCase().includes(q) ||
      r.designation.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-neutral-200">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-neutral-900 font-sans">
            Attendance & Payroll Reports
          </h1>
          <p className="text-xs text-neutral-500 font-sans mt-0.5">
            Generate, review, and export employee timesheets and working hours
          </p>
        </div>

        {/* Primary CSV Export Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={isExporting}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#087443] hover:bg-[#075B36] disabled:bg-neutral-400 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer focus:ring-2 focus:ring-[#F5D000]"
          >
            {isExporting ? (
              <RefreshCw className="w-4 h-4 animate-spin text-[#F5D000]" />
            ) : (
              <Download className="w-4 h-4 text-[#F5D000]" />
            )}
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {exportMessage && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 font-sans">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{exportMessage}</span>
        </div>
      )}

      {/* Filter Ribbon Card */}
      <div className="bg-white border border-neutral-200 rounded-md p-4 shadow-xs">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-neutral-100 text-xs font-semibold text-neutral-800 font-sans">
          <Filter className="w-3.5 h-3.5 text-neutral-500" />
          <span>Report Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Start Date */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange("startDate", e.target.value)}
              className="w-full h-8 px-2.5 text-xs font-sans border border-neutral-300 rounded bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900"
            />
          </div>

          {/* End Date */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange("endDate", e.target.value)}
              className="w-full h-8 px-2.5 text-xs font-sans border border-neutral-300 rounded bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900"
            />
          </div>

          {/* Cluster Dropdown */}
          {user.roleLevel === "SUPER_ADMIN" && (
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                Region / Cluster
              </label>
              <select
                value={filters.clusterId || ""}
                onChange={(e) => handleFilterChange("clusterId", e.target.value)}
                className="w-full h-8 px-2 text-xs border border-neutral-300 rounded bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900"
              >
                <option value="">All Regions</option>
                {clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Branch Dropdown */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Branch
            </label>
            <select
              value={filters.branchId || ""}
              onChange={(e) => handleFilterChange("branchId", e.target.value)}
              className="w-full h-8 px-2 text-xs border border-neutral-300 rounded bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900"
            >
              <option value="">All Branches</option>
              {filteredBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          {/* Product Dropdown */}
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              Product Vertical
            </label>
            <select
              value={filters.productId || ""}
              onChange={(e) => handleFilterChange("productId", e.target.value)}
              className="w-full h-8 px-2 text-xs border border-neutral-300 rounded bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-neutral-100">
          <div className="text-xs text-neutral-500 font-sans">
            Showing <strong className="text-neutral-900 font-semibold">{displayedRows.length}</strong> records
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyFilters}
              disabled={isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold rounded border border-neutral-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`} />
              <span>Apply Filters</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Data Table Card */}
      <div className="bg-white border border-neutral-200 rounded-md shadow-xs overflow-hidden">
        {/* Table Toolbar */}
        <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-neutral-600" />
            <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider font-sans">
              Attendance Records
            </span>
          </div>

          {/* Table Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search employee, branch, product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs border border-neutral-200 rounded bg-white focus:outline-hidden focus:ring-1 focus:ring-neutral-900 font-sans"
            />
          </div>
        </div>

        {/* Compact Enterprise Table */}
        <div className="overflow-x-auto max-h-[550px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 sticky top-0 z-10 font-sans text-[11px]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">DATE</th>
                <th className="py-2.5 px-3 font-semibold">EMPLOYEE</th>
                <th className="py-2.5 px-3 font-semibold">BRANCH & REGION</th>
                <th className="py-2.5 px-3 font-semibold">PRODUCT</th>
                <th className="py-2.5 px-3 font-semibold">CHECK IN</th>
                <th className="py-2.5 px-3 font-semibold">CHECK OUT</th>
                <th className="py-2.5 px-3 font-semibold">HOURS</th>
                <th className="py-2.5 px-3 font-semibold">TYPE</th>
                <th className="py-2.5 px-3 font-semibold">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 font-sans">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-500 font-mono text-xs">
                    No attendance records found matching current query parameters.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-neutral-50/70 transition-colors">
                    {/* Date */}
                    <td className="py-2 px-3 font-mono text-[11px] text-neutral-800 whitespace-nowrap">
                      {row.date}
                    </td>

                    {/* Employee */}
                    <td className="py-2 px-3">
                      <div className="font-semibold text-neutral-900 truncate max-w-[150px]">
                        {row.employeeName}
                      </div>
                      <div className="text-[10px] text-neutral-500 font-mono truncate">
                        {row.employeeId} &bull; {row.designation}
                      </div>
                    </td>

                    {/* Branch & Cluster */}
                    <td className="py-2 px-3">
                      <div className="font-medium text-neutral-800 truncate max-w-[140px]">
                        {row.branch}
                      </div>
                      <div className="text-[10px] text-neutral-400 font-mono truncate">
                        {row.cluster}
                      </div>
                    </td>

                    {/* Product */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 font-medium">
                        {row.product}
                      </span>
                    </td>

                    {/* Punch In */}
                    <td className="py-2 px-3">
                      <div className="font-mono text-[11px] text-neutral-800 font-medium whitespace-nowrap">
                        {row.punchInTime}
                      </div>
                      <div
                        className="text-[10px] text-neutral-400 font-mono truncate max-w-[130px]"
                        title={row.punchInAddress}
                      >
                        {row.punchInAddress}
                      </div>
                    </td>

                    {/* Punch Out */}
                    <td className="py-2 px-3">
                      <div className="font-mono text-[11px] text-neutral-800 font-medium whitespace-nowrap">
                        {row.punchOutTime}
                      </div>
                      <div
                        className="text-[10px] text-neutral-400 font-mono truncate max-w-[130px]"
                        title={row.punchOutAddress}
                      >
                        {row.punchOutAddress}
                      </div>
                    </td>

                    {/* Hours */}
                    <td className="py-2 px-3 font-mono text-[11px] font-semibold text-neutral-900 whitespace-nowrap">
                      {row.hoursWorked}
                    </td>

                    {/* Type */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-medium ${
                          row.attendanceType === "ON_DUTY"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-neutral-100 text-neutral-700"
                        }`}
                      >
                        {row.attendanceType}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-medium ${
                          row.status === "PRESENT"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : row.status === "LATE"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : row.status === "HALF_DAY"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Ribbon */}
        <div className="px-4 py-2.5 border-t border-neutral-200 bg-neutral-50/70 flex items-center justify-between text-xs font-sans text-neutral-500">
          <div>
            Generated for: <strong className="text-neutral-800 font-semibold">{user.name}</strong>
          </div>
          <div>All times shown in local branch time</div>
        </div>
      </div>
    </div>
  );
}
