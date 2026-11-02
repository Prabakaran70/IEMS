"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Search,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Boxes,
  Laptop,
  Check,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  scanAndGenerateAlertsAction,
  resolveAlertAction,
} from "@/actions/stock-management";

interface StockAlertRecord {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  isResolved: boolean;
  resolvedAt: Date | string | null;
  createdAt: Date | string;
  stockItemId: string | null;
  assetId: string | null;
  stockItem: {
    id: string;
    name: string;
    sku: string;
    currentStock: number;
    availableQuantity: number;
    minimumStock: number;
    reorderLevel: number;
    uom: string;
    storageLocation: string | null;
  } | null;
  asset: {
    id: string;
    assetCode: string;
    name: string;
    category: string;
    warrantyExpiry: Date | string | null;
  } | null;
}


interface Props {
  initialAlerts: StockAlertRecord[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
}

export function AlertsClient({ initialAlerts, user }: Props) {
  const router = useRouter();
  const [alerts, setAlerts] = useState<StockAlertRecord[]>(initialAlerts);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("UNRESOLVED");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [isScanning, setIsScanning] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q) ||
        (a.stockItem && a.stockItem.name.toLowerCase().includes(q)) ||
        (a.stockItem && a.stockItem.sku.toLowerCase().includes(q)) ||
        (a.asset && a.asset.name.toLowerCase().includes(q)) ||
        (a.asset && a.asset.assetCode.toLowerCase().includes(q));

      let matchesStatus = true;
      if (statusFilter === "UNRESOLVED") matchesStatus = !a.isResolved;
      else if (statusFilter === "RESOLVED") matchesStatus = a.isResolved;

      let matchesType = true;
      if (typeFilter !== "ALL") matchesType = a.type === typeFilter;

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [alerts, searchQuery, statusFilter, typeFilter]);

  const unresolvedCount = alerts.filter((a) => !a.isResolved).length;

  const handleScan = async () => {
    setIsScanning(true);
    const res = await scanAndGenerateAlertsAction();
    setIsScanning(false);
    if (res.success) {
      router.refresh();
    } else {
      alert(res.error || "Failed to scan alerts");
    }
  };

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    const res = await resolveAlertAction(id);
    setResolvingId(null);
    if (res.success) {
      router.refresh();
    } else {
      alert(res.error || "Failed to resolve alert");
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case "CRITICAL":
        return "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]";
      case "WARNING":
        return "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]";
      default:
        return "bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]";
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      <AssetNavTabs alertsCount={unresolvedCount} />

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                Live Diagnostic Engine
              </span>
              <span className="text-xs text-[#6B7280]">{unresolvedCount} active alerts</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
              Alerts & Inventory Notifications
            </h1>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Automated notifications for consumables below safety thresholds, expiring vendor warranties, and overdue maintenance.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleScan}
              disabled={isScanning}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#006837] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
              <span>{isScanning ? "Scanning Database..." : "Scan & Synchronize Alerts"}</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search alerts by title, description, SKU, or asset code..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white placeholder-[#9CA3AF]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white font-medium"
            >
              <option value="UNRESOLVED">Active / Unresolved Only</option>
              <option value="RESOLVED">Resolved History</option>
              <option value="ALL">All Alerts</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white font-medium"
            >
              <option value="ALL">All Alert Types</option>
              <option value="LOW_STOCK">LOW_STOCK (Consumables)</option>
              <option value="WARRANTY_EXPIRING">WARRANTY_EXPIRING</option>
              <option value="MAINTENANCE_DUE">MAINTENANCE_DUE</option>
            </select>
          </div>
        </div>

        {/* Alerts Cards List */}
        {filteredAlerts.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-xl border border-[#E5E7EB] shadow-xs">
            <CheckCircle2 className="w-12 h-12 text-[#006837] mx-auto mb-2 opacity-80" />
            <h3 className="font-bold text-[#111827] text-sm">No Active Alerts</h3>
            <p className="text-xs text-[#6B7280] mt-1">
              All inventory levels are above configured minimum thresholds and warranties are within operational limits.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-xl border transition-all ${
                  alert.isResolved
                    ? "bg-white border-[#E5E7EB] opacity-75"
                    : alert.severity === "CRITICAL"
                    ? "bg-white border-[#FECACA] shadow-xs"
                    : "bg-white border-[#E5E7EB] shadow-xs"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2 rounded-lg border shrink-0 ${getSeverityBadge(
                        alert.severity
                      )}`}
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs text-[#111827]">
                          {alert.title}
                        </span>
                        <span
                          className={`px-2 py-0.2 rounded-full text-[10px] font-bold border ${getSeverityBadge(
                            alert.severity
                          )}`}
                        >
                          {alert.severity}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#F7F8FA] text-[#6B7280] border border-[#E5E7EB]">
                          {alert.type}
                        </span>
                        {alert.isResolved && (
                          <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                            RESOLVED
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#6B7280] leading-relaxed">
                        {alert.message}
                      </p>

                      {/* Stock Item Context */}
                      {alert.stockItem && (
                        <div className="flex items-center gap-4 text-[11px] text-[#6B7280] pt-1">
                          <span>
                            On-Hand: <strong className="text-[#DC2626]">{alert.stockItem.currentStock} {alert.stockItem.uom}</strong>
                          </span>
                          <span>
                            Min Threshold: <strong>{alert.stockItem.minimumStock} {alert.stockItem.uom}</strong>
                          </span>
                          <span>
                            Suggested Reorder: <strong className="text-[#006837]">{alert.stockItem.reorderLevel} {alert.stockItem.uom}</strong>
                          </span>
                          {alert.stockItem.storageLocation && (
                            <span>Location: {alert.stockItem.storageLocation}</span>
                          )}
                        </div>
                      )}

                      {/* Asset Context */}
                      {alert.asset && (
                        <div className="flex items-center gap-4 text-[11px] text-[#6B7280] pt-1">
                          <span>
                            Asset Code: <strong className="text-[#006837]">{alert.asset.assetCode}</strong>
                          </span>
                          <span>Category: {alert.asset.category}</span>
                          {alert.asset.warrantyExpiry && (
                            <span>
                              Expiry Date: {new Date(alert.asset.warrantyExpiry).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                    {alert.stockItem && (
                      <Link
                        href={`/assets/receipts?itemId=${alert.stockItem.id}`}
                        className="px-3 py-1.5 rounded-lg bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] text-xs font-bold hover:bg-[#A9D8BC]/40 transition-colors flex items-center gap-1"
                      >
                        <Boxes className="w-3.5 h-3.5" />
                        <span>Order / Receive</span>
                      </Link>
                    )}

                    {!alert.isResolved && (
                      <button
                        onClick={() => handleResolve(alert.id)}
                        disabled={resolvingId === alert.id}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827] hover:bg-[#F7F8FA] transition-colors flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5 text-[#006837]" />
                        <span>{resolvingId === alert.id ? "Resolving..." : "Mark Resolved"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
