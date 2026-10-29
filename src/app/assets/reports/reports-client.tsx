"use client";

import React, { useState, useEffect } from "react";
import {
  BarChart3,
  Calendar,
  Filter,
  Download,
  IndianRupee,
  Boxes,
  Building,
  Laptop,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Search,
  FileSpreadsheet,
  History,
  RefreshCw,
} from "lucide-react";
import { AssetNavTabs } from "@/components/assets/asset-nav-tabs";
import {
  generateITAssetReportAction,
  getAuditLogsAction,
} from "@/actions/stock-management";

interface AuditLogRecord {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  details: string | null;
  createdAt: Date | string;
  performedBy: {
    id: string;
    name: string;
    employeeId: string;
  };
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
  departments: { id: string; name: string }[];
  initialAuditLogs: AuditLogRecord[];
}

const REPORT_DEFINITIONS = [
  { id: "COMPLETE_ASSET_REGISTER", name: "1. Complete Asset Register", category: "Hardware" },
  { id: "AVAILABLE_ASSETS", name: "2. Available Assets Pool", category: "Hardware" },
  { id: "EMPLOYEE_ASSIGNMENTS", name: "3. Employee-Wise Asset Assignments", category: "Allocations" },
  { id: "DEPARTMENT_DISTRIBUTION", name: "4. Department-Wise Asset Distribution", category: "Allocations" },
  { id: "STOCK_INVENTORY_SUMMARY", name: "5. Stock Inventory Summary", category: "Stock" },
  { id: "STOCK_RECEIPTS", name: "6. Stock Receipts & Inward Vouchers", category: "Stock" },
  { id: "STOCK_ISSUES", name: "7. Stock Issues to Employees", category: "Stock" },
  { id: "STOCK_RETURNS", name: "8. Stock Returns to Inventory", category: "Stock" },
  { id: "STOCK_ADJUSTMENTS", name: "9. Stock Adjustments & Write-Offs", category: "Stock" },
  { id: "LOW_STOCK_REPORT", name: "10. Low-Stock & Reorder Report", category: "Stock" },
  { id: "DAMAGED_LOST_ASSETS", name: "11. Damaged and Lost Assets", category: "Lifecycle" },
  { id: "RETIRED_ASSETS", name: "12. Retired & Decommissioned Assets", category: "Lifecycle" },
  { id: "MAINTENANCE_HISTORY", name: "13. Maintenance & Repair History", category: "Maintenance" },
  { id: "WARRANTY_EXPIRY", name: "14. Warranty Expiry & Lifecycle Report", category: "Lifecycle" },
  { id: "ASSIGNMENT_RETURN_HISTORY", name: "15. Asset Assignment & Return History", category: "Allocations" },
  { id: "INVENTORY_MOVEMENT_HISTORY", name: "16. Comprehensive Inventory Movement History", category: "Audit" },
];

import { useSearchParams, useRouter } from "next/navigation";

export function AssetReportsClient({ user, departments, initialAuditLogs }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab");

  const [activeTab, setActiveTab] = useState<"REPORTS" | "AUDIT">(
    tabParam?.toUpperCase() === "AUDIT" ? "AUDIT" : "REPORTS"
  );

  useEffect(() => {
    if (tabParam?.toUpperCase() === "AUDIT") {
      setActiveTab("AUDIT");
    } else if (tabParam?.toUpperCase() === "REPORTS") {
      setActiveTab("REPORTS");
    }
  }, [tabParam]);

  const handleTabChange = (newTab: "REPORTS" | "AUDIT") => {
    setActiveTab(newTab);
    router.replace(`/assets/reports?tab=${newTab.toLowerCase()}`, { scroll: false });
  };

  // Report Controls State
  const [selectedReport, setSelectedReport] = useState("COMPLETE_ASSET_REGISTER");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [departmentId, setDepartmentId] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  // Report Result Data State
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<(string | number)[][]>([]);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(initialAuditLogs);
  const [auditEntityTypeFilter, setAuditEntityTypeFilter] = useState("ALL");
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Fetch report on change or mount
  useEffect(() => {
    fetchReport(selectedReport);
  }, [selectedReport]);

  const fetchReport = async (reportType: string) => {
    setIsLoading(true);
    const res = await generateITAssetReportAction(reportType, {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      departmentId: departmentId || undefined,
    });
    setIsLoading(false);

    if (res.success && res.data) {
      setHeaders(res.data.headers);
      setRows(res.data.rows);
    }
  };

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    fetchReport(selectedReport);
  };

  const handleExportCSV = () => {
    if (rows.length === 0) return;
    const reportName = REPORT_DEFINITIONS.find((r) => r.id === selectedReport)?.name || "Report";
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        headers.map((h) => `"${h}"`).join(","),
        ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${reportName.replace(/[^a-zA-Z0-9]/g, "_")}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Audit Logs
  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditEntityTypeFilter === "ALL") return true;
    return log.entityType === auditEntityTypeFilter;
  });

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      <AssetNavTabs />

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                Authorized Reporting & Governance
              </span>
              <span className="text-xs text-[#6B7280]">16 Standard Reports</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
              Reports & Audit History
            </h1>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Comprehensive equipment registers, inventory movement logs, valuation summaries, and tamper-proof audit trails.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === "REPORTS" && (
              <button
                onClick={handleExportCSV}
                disabled={rows.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#006837] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Report to CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Toggle: Reports vs Audit Trail */}
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
          <button
            onClick={() => handleTabChange("REPORTS")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "REPORTS"
                ? "bg-white text-[#006837] border border-[#A9D8BC] shadow-xs"
                : "text-[#6B7280] hover:bg-white"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Standard IT Inventory Reports (16)</span>
          </button>

          <button
            onClick={() => handleTabChange("AUDIT")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === "AUDIT"
                ? "bg-white text-[#006837] border border-[#A9D8BC] shadow-xs"
                : "text-[#6B7280] hover:bg-white"
            }`}
          >
            <History className="w-4 h-4" />
            <span>Immutable Audit History ({auditLogs.length})</span>
          </button>
        </div>

        {/* Tab 1: Standard Reports */}
        {activeTab === "REPORTS" && (
          <div className="space-y-4">
            {/* Report Selector & Filters */}
            <form onSubmit={handleApplyFilter} className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                {/* 1. Report Type Dropdown */}
                <div className="md:col-span-2">
                  <label className="font-bold text-[#111827] block mb-1">
                    Select Report
                  </label>
                  <select
                    value={selectedReport}
                    onChange={(e) => setSelectedReport(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-bold"
                  >
                    {REPORT_DEFINITIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Department Filter */}
                <div>
                  <label className="font-bold text-[#111827] block mb-1">
                    Department
                  </label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    <option value="ALL">All Departments</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Date Range */}
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="font-bold text-[#111827] block mb-1">From</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full p-2 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="font-bold text-[#111827] block mb-1">To</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full p-2 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#F1F3F5]">
                <span className="text-xs text-[#6B7280]">
                  Showing <strong className="text-[#111827]">{rows.length}</strong> matching records from database.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="px-4 py-1.5 rounded-lg bg-[#006837] text-white text-xs font-bold hover:bg-[#004D29] transition-colors flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                    <span>Run Report</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Report Data Table */}
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
              {isLoading ? (
                <div className="p-16 text-center text-xs text-[#6B7280]">
                  <RefreshCw className="w-8 h-8 text-[#006837] animate-spin mx-auto mb-2" />
                  <p className="font-bold text-[#111827]">Generating Report...</p>
                  <p className="mt-0.5">Fetching records and calculating metrics.</p>
                </div>
              ) : rows.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#6B7280]">
                  <BarChart3 className="w-10 h-10 text-[#9CA3AF] mx-auto mb-2 opacity-60" />
                  <p className="font-bold text-[#111827] text-sm">No records match the report criteria</p>
                  <p className="mt-1">Try broadening the date range or filters above.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                        {headers.map((h, i) => (
                          <th key={i} className="p-3 first:pl-4 last:pr-4 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#F7F8FA]/60 transition-colors">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="p-3 first:pl-4 last:pr-4 text-[#111827] font-medium whitespace-nowrap"
                            >
                              {String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Audit History */}
        {activeTab === "AUDIT" && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">Immutable Audit Trail</h3>
                <p className="text-xs text-[#6B7280]">
                  System records of all asset registrations, procurement confirmations, issues, returns, and adjustments.
                </p>
              </div>

              <select
                value={auditEntityTypeFilter}
                onChange={(e) => setAuditEntityTypeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white font-medium"
              >
                <option value="ALL">All Entity Types</option>
                <option value="ASSET">ASSET</option>
                <option value="STOCK_ITEM">STOCK_ITEM</option>
                <option value="STOCK_RECEIPT">STOCK_RECEIPT</option>
                <option value="ASSIGNMENT">ASSIGNMENT</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
              </select>
            </div>

            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
              {filteredAuditLogs.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#6B7280]">
                  <History className="w-10 h-10 text-[#9CA3AF] mx-auto mb-2 opacity-60" />
                  <p className="font-bold text-[#111827] text-sm">No audit logs recorded</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                        <th className="p-3 pl-4">Timestamp</th>
                        <th className="p-3">Actor / Performed By</th>
                        <th className="p-3">Entity Type</th>
                        <th className="p-3">Action</th>
                        <th className="p-3 pr-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredAuditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                          <td className="p-3 pl-4 text-[#6B7280] font-mono text-[11px] whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleDateString()} {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </td>

                          <td className="p-3">
                            <span className="font-bold text-[#111827] block">{log.performedBy.name}</span>
                            <span className="text-[10px] text-[#6B7280] font-mono">{log.performedBy.employeeId}</span>
                          </td>

                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F7F8FA] text-[#6B7280] border border-[#E5E7EB]">
                              {log.entityType}
                            </span>
                          </td>

                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                              {log.action}
                            </span>
                          </td>

                          <td className="p-3 pr-4 text-[#6B7280]">
                            {log.details || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
