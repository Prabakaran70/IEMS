"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Boxes,
  Laptop,
  CheckCircle2,
  Clock,
  Wrench,
  AlertTriangle,
  Package,
  Layers,
  ArrowRight,
  TrendingDown,
  RefreshCw,
  Plus,
  ShieldCheck,
  Building,
  Calendar,
  User,
  ExternalLink,
  ChevronRight,
  FileSpreadsheet,
  PackageCheck,
  ArrowLeftRight,
  Check,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  scanAndGenerateAlertsAction,
  resolveAlertAction,
} from "@/actions/stock-management";
import {
  canManageITAssets,
  canManageStockInwarding,
  canAllocateITAssets,
} from "@/lib/rbac";

interface DashboardData {
  summary: {
    totalAssets: number;
    assignedAssets: number;
    availableAssets: number;
    maintenanceAssets: number;
    totalStockItems: number;
    totalStockUnits: number;
    lowStockItemsCount: number;
    damagedOrRetiredAssets: number;
    pendingReceipts: number;
    overdueMaintenance: number;
    outstandingReturns: number;
  };
  categoryDistribution: { category: string; count: number }[];
  departmentDistribution: { department: string; count: number }[];
  statusDistribution: { status: string; count: number }[];
  lowStockList: {
    id: string;
    name: string;
    sku: string;
    category: string;
    currentStock: number;
    minimumStock: number;
    reorderLevel: number;
    uom: string;
  }[];
  recentAssignments: {
    id: string;
    assetName: string;
    assetCode: string;
    employeeName: string;
    allocatedAt: Date | string;
    condition: string | null;
  }[];
  recentReceipts: {
    id: string;
    receiptNumber: string;
    vendor: string;
    totalAmount: number;
    receiptDate: Date | string;
    itemCount: number;
    status: string;
  }[];
  maintenanceActivities: {
    id: string;
    maintenanceCode: string;
    assetName: string;
    assetCode: string;
    problemDescription: string;
    status: string;
    reportedDate: Date | string;
  }[];
  recentStockMovements: {
    id: string;
    type: string;
    itemName: string;
    sku: string;
    quantity: number;
    balanceAfter: number;
    performedByName: string;
    createdAt: Date | string;
    reason: string | null;
  }[];
  activeAlerts: {
    id: string;
    type: string;
    severity: string;
    title: string;
    message: string;
    createdAt: Date | string;
    stockItemId: string | null;
    assetId: string | null;
  }[];
  activeAlertsCount: number;
}

interface DashboardClientProps {
  initialData: DashboardData;
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
}

export function AssetDashboardClient({ initialData, user }: DashboardClientProps) {
  const router = useRouter();
  const [data, setData] = useState<DashboardData>(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [resolvingAlertId, setResolvingAlertId] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleScanAlerts = async () => {
    setIsScanning(true);
    const res = await scanAndGenerateAlertsAction();
    setIsScanning(false);
    if (res.success) {
      setNotification("All background checks synchronized: Low-stock, warranty, and maintenance alerts updated.");
      router.refresh();
      setTimeout(() => setNotification(null), 4000);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    setResolvingAlertId(alertId);
    const res = await resolveAlertAction(alertId);
    setResolvingAlertId(null);
    if (res.success) {
      setData((prev) => ({
        ...prev,
        activeAlerts: prev.activeAlerts.filter((a) => a.id !== alertId),
        activeAlertsCount: Math.max(0, prev.activeAlertsCount - 1),
      }));
      setNotification("Alert resolved successfully.");
      setTimeout(() => setNotification(null), 3000);
    }
  };

  const { summary } = data;

  const kpiCards = [
    {
      title: "Total Registered Assets",
      value: summary.totalAssets,
      subtext: "Individually tracked hardware",
      icon: Laptop,
      color: "text-[#006837]",
      bg: "bg-[#E8F4ED]",
      border: "border-[#A9D8BC]",
      href: "/assets/register?tab=register",
    },
    {
      title: "Available Assets",
      value: summary.availableAssets,
      subtext: "Ready for employee assignment",
      icon: CheckCircle2,
      color: "text-[#004D29]",
      bg: "bg-[#E8F4ED]",
      border: "border-[#A9D8BC]",
      href: "/assets/register?tab=register&status=AVAILABLE",
    },
    {
      title: "Assigned Assets",
      value: summary.assignedAssets,
      subtext: `${summary.totalAssets > 0 ? Math.round((summary.assignedAssets / summary.totalAssets) * 100) : 0}% fleet in active use`,
      icon: User,
      color: "text-[#006837]",
      bg: "bg-[#E8F4ED]",
      border: "border-[#A9D8BC]",
      href: "/assets/register?tab=assignments",
    },
    {
      title: "Under Maintenance",
      value: summary.maintenanceAssets,
      subtext: "Excluded from active pool",
      icon: Wrench,
      color: "text-[#B45309]",
      bg: "bg-[#FFFBEB]",
      border: "border-[#FECACA]",
      href: "/assets/register?tab=maintenance",
    },
    {
      title: "Total Stock Items",
      value: summary.totalStockItems,
      subtext: "Consumables & bulk catalog",
      icon: Boxes,
      color: "text-[#006837]",
      bg: "bg-[#E8F4ED]",
      border: "border-[#A9D8BC]",
      href: "/assets/inventory?tab=stock",
    },
    {
      title: "Usable Stock Units",
      value: summary.totalStockUnits,
      subtext: "On-hand inventory balance",
      icon: Package,
      color: "text-[#004D29]",
      bg: "bg-[#E8F4ED]",
      border: "border-[#A9D8BC]",
      href: "/assets/inventory?tab=stock",
    },
    {
      title: "Low-Stock Items",
      value: summary.lowStockItemsCount,
      subtext: "At or below reorder threshold",
      icon: TrendingDown,
      color: summary.lowStockItemsCount > 0 ? "text-[#DC2626]" : "text-[#006837]",
      bg: summary.lowStockItemsCount > 0 ? "bg-[#FEF2F2]" : "bg-[#E8F4ED]",
      border: summary.lowStockItemsCount > 0 ? "border-[#FECACA]" : "border-[#A9D8BC]",
      href: "/assets/inventory?tab=stock&filter=low",
    },
    {
      title: "Pending Stock Receipts",
      value: summary.pendingReceipts,
      subtext: "Draft inward vouchers to confirm",
      icon: PackageCheck,
      color: summary.pendingReceipts > 0 ? "text-[#B45309]" : "text-[#6B7280]",
      bg: summary.pendingReceipts > 0 ? "bg-[#FFFBEB]" : "bg-[#F7F8FA]",
      border: summary.pendingReceipts > 0 ? "border-[#FECACA]" : "border-[#E5E7EB]",
      href: "/assets/inventory?tab=receipts&status=DRAFT",
    },
    {
      title: "Overdue / Action Items",
      value: (summary.overdueMaintenance || 0) + (summary.outstandingReturns || 0),
      subtext: `${summary.overdueMaintenance || 0} overdue mnt • ${summary.outstandingReturns || 0} overdue ret`,
      icon: AlertTriangle,
      color: (summary.overdueMaintenance || 0) + (summary.outstandingReturns || 0) > 0 ? "text-[#DC2626]" : "text-[#6B7280]",
      bg: (summary.overdueMaintenance || 0) + (summary.outstandingReturns || 0) > 0 ? "bg-[#FEF2F2]" : "bg-[#F7F8FA]",
      border: (summary.overdueMaintenance || 0) + (summary.outstandingReturns || 0) > 0 ? "border-[#FECACA]" : "border-[#E5E7EB]",
      href: "/assets/register?tab=maintenance",
    },
  ];

  return (
    <div className="space-y-6 w-full">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#6B7280]">Real-time Database Overview</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
            IT Asset & Inventory Command Center
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Automated end-to-end workflows: Enter data once; statuses, stock balances, movements, and alerts update instantly.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E7EB] bg-white text-xs font-semibold text-[#111827] hover:bg-[#F7F8FA] transition-colors"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-[#006837]" : "text-[#6B7280]"}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleScanAlerts}
            disabled={isScanning}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#A9D8BC] bg-[#E8F4ED] text-xs font-semibold text-[#006837] hover:bg-[#A9D8BC]/40 transition-colors"
            title="Trigger background threshold audit"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#006837]" />
            <span>{isScanning ? "Evaluating..." : "Evaluate Alerts"}</span>
          </button>

          {canManageITAssets(user as any) && (
            <Link
              href="/assets/register?tab=register&action=add"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#006837] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Asset</span>
            </Link>
          )}

          {canManageStockInwarding(user as any) && (
            <Link
              href="/assets/inventory?tab=receipts"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#004D29] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Receive Stock</span>
            </Link>
          )}

          {canAllocateITAssets(user as any) && (
            <Link
              href="/assets/register?tab=assignments"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#006837] bg-white text-[#006837] text-xs font-semibold hover:bg-[#E8F4ED] transition-colors shadow-xs"
            >
              <User className="w-3.5 h-3.5" />
              <span>Assign Asset</span>
            </Link>
          )}
        </div>
      </div>

      {/* Notification Banner if any */}
      {notification && (
          <div className="p-3.5 rounded-lg bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837] text-xs font-medium flex flex-wrap items-center justify-between gap-2">
            <span>{notification}</span>
              <button onClick={() => setNotification(null)} className="text-[#006837] font-bold hover:underline shrink-0">
                Dismiss
              </button>
          </div>
        )}

          {/* 9 Summary Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {kpiCards.map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={idx}
                  href={kpi.href}
                  className={`bg-white p-3.5 rounded-xl border border-[#E5E7EB] hover:border-[#006837] hover:shadow-xs transition-all group relative overflow-hidden flex flex-col justify-between ${idx === 8 ? "col-span-2 md:col-span-1" : ""
                    }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-semibold text-[#6B7280] truncate">
                        {kpi.title}
                      </span>
                      <div className={`p-1.5 rounded-lg ${kpi.bg} ${kpi.color} border ${kpi.border}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-bold text-[#111827]">
                        {kpi.value.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#F1F3F5]">
                    <span className="text-[10px] text-[#6B7280] truncate">
                      {kpi.subtext}
                    </span>
                    <ChevronRight className="w-3 h-3 text-[#9CA3AF] group-hover:text-[#006837] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Integrated Real-Time Alerts & Action Center */}
          {data.activeAlerts && data.activeAlerts.length > 0 && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
                <div className="p-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F9FAFB]">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#111827] flex items-center gap-2">
                        <span>Active Alerts & Action Center</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                          {data.activeAlerts.length} Active
                        </span>
                      </h3>
                      <p className="text-[11px] text-[#6B7280]">
                        Automated background triggers: Low stock thresholds, overdue maintenance, and expiring warranties.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleScanAlerts}
                    disabled={isScanning}
                    className="text-xs text-[#006837] hover:underline font-semibold"
                  >
                    Re-evaluate
                  </button>
                </div>

                <div className="divide-y divide-[#E5E7EB] max-h-72 overflow-y-auto">
                  {data.activeAlerts.map((alert) => {
                    const isCritical = alert.severity === "CRITICAL";
                    const isWarning = alert.severity === "WARNING";
                    const badgeColor = isCritical
                      ? "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]"
                      : isWarning
                        ? "bg-[#FFFBEB] text-[#B45309] border-[#FECACA]"
                        : "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]";

                    return (
                      <div
                        key={alert.id}
                        className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F7F8FA]/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeColor}`}>
                              {alert.type.replace(/_/g, " ")}
                            </span>
                            <span className="text-xs font-bold text-[#111827]">
                              {alert.title}
                            </span>
                            <span className="text-[10px] text-[#6B7280]">
                              {new Date(alert.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B7280] mt-1">
                            {alert.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {alert.stockItemId && (
                            <Link
                              href={`/assets/inventory?tab=receipts&itemId=${alert.stockItemId}`}
                              className="px-2.5 py-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-[11px] hover:bg-[#A9D8BC]/40 transition-colors"
                            >
                              Receive Stock
                            </Link>
                          )}
                          {alert.assetId && (
                            <Link
                              href="/assets/register?tab=maintenance"
                              className="px-2.5 py-1 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FECACA] font-bold text-[11px] hover:bg-[#FECACA]/40 transition-colors"
                            >
                              View Ticket
                            </Link>
                          )}
                          <button
                            onClick={() => handleResolveAlert(alert.id)}
                            disabled={resolvingAlertId === alert.id}
                            className="px-2.5 py-1 rounded border border-[#E5E7EB] bg-white text-[#111827] text-[11px] font-semibold hover:bg-[#F7F8FA] transition-colors flex items-center gap-1"
                          >
                            <Check className="w-3 h-3 text-[#006837]" />
                            <span>{resolvingAlertId === alert.id ? "Resolving..." : "Resolve"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
        )}

              {/* Visualizations & Distributions Section */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 1. Asset Distribution by Category */}
                <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
                        <Laptop className="w-4 h-4 text-[#006837]" />
                        <span>Assets by Category</span>
                      </h2>
                      <Link href="/assets/register?tab=register" className="text-xs text-[#006837] hover:underline font-semibold">
                        Register
                      </Link>
                    </div>

                    {data.categoryDistribution.length === 0 ? (
                      <p className="text-xs text-[#6B7280] py-6 text-center">No assets registered yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {data.categoryDistribution.map((item, idx) => {
                          const percentage = summary.totalAssets > 0 ? Math.round((item.count / summary.totalAssets) * 100) : 0;
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-[#111827]">{item.category}</span>
                                <span className="text-[#6B7280] font-bold">
                                  {item.count} ({percentage}%)
                                </span>
                              </div>
                              <div className="w-full bg-[#F1F3F5] h-2 rounded-full overflow-hidden">
                                <div
                                  className="bg-[#006837] h-full rounded-full transition-all duration-500"
                                  style={{ width: `${Math.max(percentage, 5)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px] text-[#6B7280]">
                    <span>Hardware Asset Register</span>
                    <span className="font-bold text-[#006837]">{summary.totalAssets} total</span>
                  </div>
                </div>

                {/* 2. Asset Status Distribution */}
                <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#004D29]" />
                        <span>Asset Lifecycle Status</span>
                      </h2>
                      <Link href="/assets/register?tab=register" className="text-xs text-[#006837] hover:underline font-semibold">
                        View Assets
                      </Link>
                    </div>

                    {data.statusDistribution.length === 0 ? (
                      <p className="text-xs text-[#6B7280] py-6 text-center">No lifecycle data yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {data.statusDistribution.map((item, idx) => {
                          const percentage = summary.totalAssets > 0 ? Math.round((item.count / summary.totalAssets) * 100) : 0;
                          const isAvailable = item.status === "AVAILABLE";
                          const isAssigned = item.status === "ASSIGNED";
                          const isMaintenance = item.status === "UNDER_MAINTENANCE";

                          const barColor = isAvailable
                            ? "bg-[#006837]"
                            : isAssigned
                              ? "bg-[#004D29]"
                              : isMaintenance
                                ? "bg-[#F59E0B]"
                                : "bg-[#DC2626]";

                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-[#111827]">{item.status}</span>
                                <span className="text-[#6B7280] font-bold">
                                  {item.count} ({percentage}%)
                                </span>
                              </div>
                              <div className="w-full bg-[#F1F3F5] h-2 rounded-full overflow-hidden">
                                <div
                                  className={`${barColor} h-full rounded-full transition-all duration-500`}
                                  style={{ width: `${Math.max(percentage, 5)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px] text-[#6B7280]">
                    <span>Controlled status transitions</span>
                    <span className="font-bold text-[#006837]">Active Lifecycle</span>
                  </div>
                </div>

                {/* 3. Assets by Department */}
                <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
                        <Building className="w-4 h-4 text-[#006837]" />
                        <span>Assets by Department</span>
                      </h2>
                      <Link href="/assets/reports" className="text-xs text-[#006837] hover:underline font-semibold">
                        Reports
                      </Link>
                    </div>

                    {data.departmentDistribution.length === 0 ? (
                      <p className="text-xs text-[#6B7280] py-6 text-center">No departmental allocations yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {data.departmentDistribution.map((item, idx) => {
                          const percentage = summary.totalAssets > 0 ? Math.round((item.count / summary.totalAssets) * 100) : 0;
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-medium">
                                <span className="text-[#111827] truncate">{item.department}</span>
                                <span className="text-[#6B7280] font-bold shrink-0">
                                  {item.count} items
                                </span>
                              </div>
                              <div className="w-full bg-[#F1F3F5] h-2 rounded-full overflow-hidden">
                                <div
                                  className="bg-[#004D29] h-full rounded-full transition-all duration-500"
                                  style={{ width: `${Math.max(percentage, 6)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px] text-[#6B7280]">
                    <span>Synced with HRMS directory</span>
                    <span className="font-bold text-[#006837]">Active</span>
                  </div>
                </div>
              </div>

              {/* Low-Stock Consumables Table */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
                  <div className="p-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                        <TrendingDown className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#111827]">
                          Consumables Reorder & Low-Stock Alerts
                        </h3>
                        <p className="text-[11px] text-[#6B7280]">
                          Items currently below minimum threshold or reorder level
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/assets/inventory?tab=stock&filter=low"
                      className="text-xs text-[#006837] hover:underline font-semibold flex items-center gap-1"
                    >
                      <span>Manage Inventory</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {data.lowStockList.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#6B7280]">
                      <CheckCircle2 className="w-8 h-8 text-[#006837] mx-auto mb-2 opacity-80" />
                      <p className="font-bold text-[#111827]">All stock items are well stocked</p>
                      <p className="mt-0.5">No consumable items are currently below minimum thresholds.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[680px] text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                              <th className="p-3 pl-4">Item Name</th>
                              <th className="p-3">SKU</th>
                              <th className="p-3">Category</th>
                              <th className="p-3 text-center">Available Stock</th>
                              <th className="p-3 text-center">Min Threshold</th>
                              <th className="p-3 text-center">Reorder Level</th>
                              <th className="p-3 text-center">Deficit</th>
                              <th className="p-3 pr-4 text-right">Quick Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB]">
                            {data.lowStockList.map((item) => {
                              const deficit = Math.max(0, item.minimumStock - item.currentStock);
                              return (
                                <tr key={item.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                                  <td className="p-3 pl-4 font-bold text-[#111827]">
                                    {item.name}
                                  </td>
                                  <td className="p-3 font-mono text-[#6B7280]">
                                    {item.sku}
                                  </td>
                                  <td className="p-3">
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F7F8FA] text-[#6B7280] border border-[#E5E7EB]">
                                      {item.category}
                                    </span>
                                  </td>
                                  <td className="p-3 text-center font-bold text-[#DC2626]">
                                    {item.currentStock} {item.uom}
                                  </td>
                                  <td className="p-3 text-center text-[#6B7280]">
                                    {item.minimumStock} {item.uom}
                                  </td>
                                  <td className="p-3 text-center text-[#6B7280]">
                                    {item.reorderLevel} {item.uom}
                                  </td>
                                  <td className="p-3 text-center">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                                      -{deficit} {item.uom}
                                    </span>
                                  </td>
                                  <td className="p-3 pr-4 text-right">
                                    <Link
                                      href={`/assets/inventory?tab=receipts&itemId=${item.id}`}
                                      className="px-2.5 py-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-[11px] hover:bg-[#A9D8BC]/40 transition-colors"
                                    >
                                      + Receive Stock
                                    </Link>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                    </div>
                  )}
                </div>

                {/* Operational Feeds: Assignments, Movements & Maintenance */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Recent Asset Assignments */}
                  <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-[#006837]" />
                          <h3 className="text-sm font-bold text-[#111827]">
                            Recent Assignments
                          </h3>
                        </div>
                        <Link href="/assets/register?tab=assignments" className="text-xs text-[#006837] hover:underline font-semibold">
                          Manage
                        </Link>
                      </div>

                      {data.recentAssignments.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#6B7280]">
                          No recent asset assignments.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB]">
                          {data.recentAssignments.map((a) => (
                            <div key={a.id} className="p-3 flex items-center justify-between hover:bg-[#F7F8FA]/60 transition-colors">
                              <div className="min-w-0 flex-1 pr-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-[#111827] truncate">
                                    {a.assetName}
                                  </span>
                                  <span className="text-[10px] font-mono px-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                                    {a.assetCode}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                                  {a.employeeName} • {new Date(a.allocatedAt).toLocaleDateString()}
                                </p>
                              </div>

                              <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] shrink-0">
                                Active
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-[#F7F8FA] border-t border-[#E5E7EB] text-right">
                      <Link href="/assets/register?tab=assignments" className="text-xs font-bold text-[#006837] hover:underline">
                        View All Allocations →
                      </Link>
                    </div>
                  </div>

                  {/* Recent Stock Movements / Transactions */}
                  <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ArrowLeftRight className="w-4 h-4 text-[#004D29]" />
                          <h3 className="text-sm font-bold text-[#111827]">
                            Recent Stock Transactions
                          </h3>
                        </div>
                        <Link href="/assets/inventory?tab=movements" className="text-xs text-[#006837] hover:underline font-semibold">
                          Ledger
                        </Link>
                      </div>

                      {(!data.recentStockMovements || data.recentStockMovements.length === 0) ? (
                        <div className="p-6 text-center text-xs text-[#6B7280]">
                          No stock transactions recorded yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB]">
                          {data.recentStockMovements.map((sm) => {
                            const isPositive = sm.quantity > 0;
                            return (
                              <div key={sm.id} className="p-3 flex items-center justify-between hover:bg-[#F7F8FA]/60 transition-colors">
                                <div className="min-w-0 flex-1 pr-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-[#111827] truncate">
                                      {sm.itemName}
                                    </span>
                                    <span className="text-[10px] font-mono text-[#6B7280]">
                                      {sm.sku}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                                    {sm.reason || sm.type} • {new Date(sm.createdAt).toLocaleDateString()}
                                  </p>
                                </div>

                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${isPositive
                                      ? "bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]"
                                      : "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]"
                                    }`}
                                >
                                  {isPositive ? `+${sm.quantity}` : sm.quantity}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-[#F7F8FA] border-t border-[#E5E7EB] text-right">
                      <Link href="/assets/inventory?tab=movements" className="text-xs font-bold text-[#006837] hover:underline">
                        View Movement Ledger →
                      </Link>
                    </div>
                  </div>

                  {/* Maintenance & Repair Activities */}
                  <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Wrench className="w-4 h-4 text-[#B45309]" />
                          <h3 className="text-sm font-bold text-[#111827]">
                            Maintenance & Service
                          </h3>
                        </div>
                        <Link href="/assets/register?tab=maintenance" className="text-xs text-[#006837] hover:underline font-semibold">
                          All Tickets
                        </Link>
                      </div>

                      {data.maintenanceActivities.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#6B7280]">
                          No active maintenance tickets in progress.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E5E7EB]">
                          {data.maintenanceActivities.map((m) => (
                            <div key={m.id} className="p-3 flex items-center justify-between hover:bg-[#F7F8FA]/60 transition-colors">
                              <div className="min-w-0 flex-1 pr-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-[#111827] truncate">
                                    {m.assetName}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#6B7280]">
                                    {m.maintenanceCode}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                                  {m.problemDescription}
                                </p>
                              </div>

                              <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-[#FFFBEB] text-[#B45309] border border-[#FECACA] shrink-0">
                                {m.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-[#F7F8FA] border-t border-[#E5E7EB] text-right">
                      <Link href="/assets/register?tab=maintenance" className="text-xs font-bold text-[#006837] hover:underline">
                        View Maintenance Register →
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
              );
}
