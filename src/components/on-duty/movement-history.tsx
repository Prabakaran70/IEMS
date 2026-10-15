"use client";

import React, { useState } from "react";
import { OnDutyStatus } from "@prisma/client";
import {
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Briefcase,
  Compass,
} from "lucide-react";

export interface MovementLogItem {
  id: string;
  createdAt: Date | string;
  purpose: string;
  destination: string;
  expectedReturnTime: Date | string;
  status: OnDutyStatus;
  user: {
    id: string;
    name: string;
    employeeId: string;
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
  approvedBy?: {
    id: string;
    name: string;
    employeeId: string;
  } | null;
}

interface MovementHistoryProps {
  logs: MovementLogItem[];
  availableProducts?: string[];
  title?: string;
  subtitle?: string;
}

const statusBadgeStyles: Record<OnDutyStatus, string> = {
  [OnDutyStatus.PENDING]: "bg-amber-50 text-amber-700 border-amber-200",
  [OnDutyStatus.APPROVED]: "bg-blue-50 text-blue-700 border-blue-200",
  [OnDutyStatus.COMPLETED]: "bg-neutral-100 text-neutral-700 border-neutral-200",
  [OnDutyStatus.REJECTED]: "bg-rose-50 text-rose-700 border-rose-200",
};

export function MovementHistory({
  logs,
  availableProducts = [],
  title = "Outdoor Duty & Movement Register",
  subtitle = "Outdoor duty requests and approval history",
}: MovementHistoryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [productFilter, setProductFilter] = useState<string>("ALL");

  const formatDate = (val: Date | string) => {
    const d = new Date(val);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatTime = (val: Date | string) => {
    const d = new Date(val);
    return d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    if (statusFilter !== "ALL" && log.status !== statusFilter) return false;
    if (
      productFilter !== "ALL" &&
      log.user.product?.name !== productFilter
    ) {
      return false;
    }

    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchName = log.user.name.toLowerCase().includes(q);
      const matchEmpId = log.user.employeeId.toLowerCase().includes(q);
      const matchDest = log.destination.toLowerCase().includes(q);
      const matchPurpose = log.purpose.toLowerCase().includes(q);
      if (!matchName && !matchEmpId && !matchDest && !matchPurpose) {
        return false;
      }
    }

    return true;
  });

  return (
    <div className="space-y-3">
      {/* Title & Filter Bar */}
      <div className="bg-white border border-neutral-200 rounded-md p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-neutral-600" />
              {title}
            </h3>
            <p className="text-[11px] font-mono text-neutral-500 mt-0.5">
              {subtitle}
            </p>
          </div>

          <div className="text-xs font-mono text-neutral-500">
            Displaying <strong className="text-neutral-900">{filteredLogs.length}</strong> of {logs.length} movement records
          </div>
        </div>

        {/* Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-neutral-100">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destination, staff, purpose..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Statuses</option>
              <option value={OnDutyStatus.PENDING}>PENDING (Awaiting Approval)</option>
              <option value={OnDutyStatus.APPROVED}>APPROVED (In Field)</option>
              <option value={OnDutyStatus.COMPLETED}>COMPLETED (Returned / Checked Out)</option>
              <option value={OnDutyStatus.REJECTED}>REJECTED</option>
            </select>
          </div>

          {/* Product Filter */}
          {availableProducts.length > 0 && (
            <div>
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
              >
                <option value="ALL">All Lines of Business</option>
                {availableProducts.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                <th className="px-4 py-2 font-medium">Date</th>
                <th className="px-4 py-2 font-medium">Staff Personnel</th>
                <th className="px-4 py-2 font-medium">Product</th>
                <th className="px-4 py-2 font-medium">Purpose</th>
                <th className="px-4 py-2 font-medium">Destination</th>
                <th className="px-4 py-2 font-medium">Exit Time</th>
                <th className="px-4 py-2 font-medium">Return By</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium text-right">Authorized By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-xs text-neutral-500 font-mono"
                  >
                    No movement records found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-neutral-50/80 transition-colors h-9"
                  >
                    <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-700 whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="px-4 py-1.5 font-medium text-neutral-900 whitespace-nowrap">
                      <div className="leading-tight">{log.user.name}</div>
                      <div className="text-[10px] text-neutral-500 font-mono leading-none mt-0.5">
                        {log.user.employeeId}
                      </div>
                    </td>
                    <td className="px-4 py-1.5">
                      {log.user.product ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.2 text-[10px] font-medium border bg-neutral-100 text-neutral-700 border-neutral-200 font-mono">
                          {log.user.product.name}
                        </span>
                      ) : (
                        <span className="text-neutral-400 font-mono text-[10px]">&mdash;</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 font-semibold text-neutral-800 whitespace-nowrap">
                      {log.purpose}
                    </td>
                    <td className="px-4 py-1.5 text-neutral-700 max-w-xs truncate" title={log.destination}>
                      {log.destination}
                    </td>
                    <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                      {formatTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-1.5 font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                      {formatTime(log.expectedReturnTime)}
                    </td>
                    <td className="px-4 py-1.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                          statusBadgeStyles[log.status]
                        }`}
                      >
                        {log.status === OnDutyStatus.APPROVED && "IN FIELD"}
                        {log.status === OnDutyStatus.PENDING && "PENDING"}
                        {log.status === OnDutyStatus.COMPLETED && "COMPLETED"}
                        {log.status === OnDutyStatus.REJECTED && "REJECTED"}
                      </span>
                    </td>
                    <td className="px-4 py-1.5 text-right font-mono text-[11px] text-neutral-600 whitespace-nowrap">
                      {log.approvedBy ? (
                        <span title={`Authorized by ${log.approvedBy.name}`}>
                          {log.approvedBy.name}
                        </span>
                      ) : (
                        <span className="text-neutral-400">&mdash;</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
          <span>Outdoor Duty Movement Register &bull; Verified Records</span>
          <span>Security Regulated</span>
        </div>
      </div>
    </div>
  );
}
