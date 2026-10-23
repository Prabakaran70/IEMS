"use client";

import React, { useState, useMemo } from "react";
import {
  ArrowLeftRight,
  Search,
  Download,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Package,
  Boxes,
  User,
  Calendar,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";

interface MovementRecord {
  id: string;
  type: string;
  quantity: number;
  balanceAfter: number;
  fromLocation: string | null;
  toLocation: string | null;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  notes: string | null;
  createdAt: Date | string;
  stockItem: {
    name: string;
    sku: string;
    uom: string;
    category: string;
  };
  performedBy: {
    name: string;
    employeeId: string;
  };
}

interface Props {
  initialMovements: MovementRecord[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
  hideNavTabs?: boolean;
}

export function StockMovementsClient({
  initialMovements,
  user,
  hideNavTabs = false,
}: Props) {
  const [movements] = useState<MovementRecord[]>(initialMovements);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        m.stockItem.name.toLowerCase().includes(q) ||
        m.stockItem.sku.toLowerCase().includes(q) ||
        (m.referenceId && m.referenceId.toLowerCase().includes(q)) ||
        (m.reason && m.reason.toLowerCase().includes(q)) ||
        m.performedBy.name.toLowerCase().includes(q);

      const matchesType = typeFilter === "ALL" || m.type === typeFilter;

      const matchesDate =
        !dateFilter ||
        new Date(m.createdAt).toISOString().split("T")[0] === dateFilter;

      return matchesSearch && matchesType && matchesDate;
    });
  }, [movements, searchQuery, typeFilter, dateFilter]);

  const handleExportCSV = () => {
    const headers = ["Timestamp", "Type", "Item Name", "SKU", "Delta Qty", "Balance After", "Reference", "Reason", "Performed By"];
    const rows = filteredMovements.map((m) => [
      `"${new Date(m.createdAt).toISOString()}"`,
      m.type,
      `"${m.stockItem.name}"`,
      m.stockItem.sku,
      m.quantity > 0 ? `+${m.quantity}` : `${m.quantity}`,
      m.balanceAfter,
      `"${m.referenceId || ""}"`,
      `"${m.reason || ""}"`,
      `"${m.performedBy.name}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Stock_Movements_Ledger_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getMovementBadge = (type: string, quantity: number) => {
    const isPositive = quantity > 0;
    switch (type) {
      case "RECEIPT":
        return {
          label: "RECEIPT INWARD",
          bg: "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]",
          icon: ArrowUpRight,
        };
      case "ISSUE_TO_EMPLOYEE":
        return {
          label: "EMPLOYEE ISSUE",
          bg: "bg-[#EFF8FF] text-[#175CD3] border-[#B2DDFF]",
          icon: ArrowDownRight,
        };
      case "RETURN_FROM_EMPLOYEE":
        return {
          label: "EMPLOYEE RETURN",
          bg: "bg-[#F4F3FF] text-[#5925DC] border-[#D9D6FE]",
          icon: ArrowUpRight,
        };
      case "DAMAGED_WRITE_OFF":
        return {
          label: "DAMAGED WRITE-OFF",
          bg: "bg-[#FEF3F2] text-[#D92D20] border-[#FECDCA]",
          icon: ArrowDownRight,
        };
      case "MANUAL_ADJUSTMENT":
        return {
          label: "AUDIT ADJUSTMENT",
          bg: isPositive
            ? "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]"
            : "bg-[#FFF4ED] text-[#B54708] border-[#FECDCA]",
          icon: isPositive ? ArrowUpRight : ArrowDownRight,
        };
      default:
        return {
          label: type,
          bg: "bg-[#F7F9F8] text-[#66736A] border-[#E4EAE5]",
          icon: ArrowLeftRight,
        };
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F9F8]">
      {!hideNavTabs && <AssetNavTabs />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E4EAE5] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
                Immutable Movement Ledger
              </span>
              <span className="text-xs text-[#66736A]">{movements.length} logged transactions</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#17231C] mt-1.5">
              Stock Movements & Audit Ledger
            </h1>
            <p className="text-xs text-[#66736A] mt-0.5">
              Chronological log of all receipts, issues, returns, adjustments, and damaged write-offs with post-transaction balances.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E4EAE5] bg-white text-xs font-semibold text-[#17231C] hover:bg-[#F7F9F8] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#66736A]" />
              <span>Export Ledger</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A0AFA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by SKU, item name, reference voucher, reason, or actor..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white placeholder-[#A0AFA4]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Movement Types</option>
              <option value="RECEIPT">RECEIPT (Inward)</option>
              <option value="ISSUE_TO_EMPLOYEE">ISSUE_TO_EMPLOYEE</option>
              <option value="RETURN_FROM_EMPLOYEE">RETURN_FROM_EMPLOYEE</option>
              <option value="MANUAL_ADJUSTMENT">MANUAL_ADJUSTMENT</option>
              <option value="DAMAGED_WRITE_OFF">DAMAGED_WRITE_OFF</option>
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white"
            />

            {dateFilter && (
              <button
                onClick={() => setDateFilter("")}
                className="text-xs text-[#D92D20] font-semibold hover:underline"
              >
                Clear Date
              </button>
            )}
          </div>
        </div>

        {/* Movements Table */}
        <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xs overflow-hidden">
          {filteredMovements.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#66736A]">
              <ArrowLeftRight className="w-10 h-10 text-[#A0AFA4] mx-auto mb-2 opacity-60" />
              <p className="font-bold text-[#17231C] text-sm">No stock movements recorded</p>
              <p className="mt-1">Movements appear automatically when you confirm receipts, issue consumables, or make adjustments.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E4EAE5] text-[#66736A] font-bold">
                    <th className="p-3 pl-4">Timestamp</th>
                    <th className="p-3">Movement Type</th>
                    <th className="p-3">Item & SKU</th>
                    <th className="p-3 text-center">Delta Quantity</th>
                    <th className="p-3 text-center">Balance After</th>
                    <th className="p-3">Reference Voucher</th>
                    <th className="p-3">Reason / Details</th>
                    <th className="p-3 pr-4 text-right">Performed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE5]">
                  {filteredMovements.map((m) => {
                    const badge = getMovementBadge(m.type, m.quantity);
                    const Icon = badge.icon;
                    const isPositive = m.quantity > 0;

                    return (
                      <tr key={m.id} className="hover:bg-[#F7F9F8]/60 transition-colors">
                        <td className="p-3 pl-4 text-[#66736A] font-mono text-[11px] whitespace-nowrap">
                          {new Date(m.createdAt).toLocaleDateString()} {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </td>

                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${badge.bg}`}>
                            <Icon className="w-3 h-3" />
                            <span>{badge.label}</span>
                          </span>
                        </td>

                        <td className="p-3">
                          <div className="font-bold text-[#17231C]">{m.stockItem.name}</div>
                          <div className="text-[10px] font-mono text-[#087443]">{m.stockItem.sku}</div>
                        </td>

                        <td className="p-3 text-center">
                          <span
                            className={`font-mono font-bold text-xs ${
                              isPositive ? "text-[#087443]" : "text-[#D92D20]"
                            }`}
                          >
                            {isPositive ? `+${m.quantity}` : `${m.quantity}`} {m.stockItem.uom}
                          </span>
                        </td>

                        <td className="p-3 text-center font-bold text-[#17231C] font-mono">
                          {m.balanceAfter} {m.stockItem.uom}
                        </td>

                        <td className="p-3 font-mono text-[#66736A]">
                          {m.referenceId ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#F7F9F8] border border-[#E4EAE5] text-[10px]">
                              {m.referenceId}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>

                        <td className="p-3 text-[#66736A] max-w-xs truncate">
                          {m.reason || m.notes || "-"}
                        </td>

                        <td className="p-3 pr-4 text-right">
                          <div className="font-semibold text-[#17231C]">{m.performedBy.name}</div>
                          <div className="text-[10px] text-[#66736A] font-mono">{m.performedBy.employeeId}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
