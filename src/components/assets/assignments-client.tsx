"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  UserCheck,
  Search,
  Plus,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  User,
  Laptop,
  Boxes,
  RotateCcw,
  AlertTriangle,
  X,
  FileText,
  Calendar,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  assignAssetAction,
  returnAssetRecordAction,
  issueStockConsumableAction,
  returnStockConsumableAction,
} from "@/actions/stock-management";

interface AllocationRecord {
  id: string;
  assetId: string;
  userId: string;
  allocatedAt: Date | string;
  returnedAt: Date | string | null;
  conditionOnIssue: string | null;
  conditionOnReturn: string | null;
  expectedReturnDate: Date | string | null;
  accessories: string | null;
  handoverNotes: string | null;
  inspectionNotes: string | null;
  damageNotes: string | null;
  isRepairRequired: boolean;
  asset: {
    id: string;
    assetCode: string;
    name: string;
    category: string;
    serialNumber: string | null;
    status: string;
  };
  user: {
    id: string;
    name: string;
    employeeId: string;
    department: { name: string } | null;
  };
  allocatedBy: {
    name: string;
  };
}

interface StockIssueRecord {
  id: string;
  stockItemId: string;
  userId: string;
  quantity: number;
  returnedQuantity: number;
  issuedAt: Date | string;
  returnedAt: Date | string | null;
  status: string;
  purpose: string | null;
  notes: string | null;
  stockItem: {
    id: string;
    name: string;
    sku: string;
    uom: string;
  };
  user: {
    id: string;
    name: string;
    employeeId: string;
  };
  issuedBy: {
    name: string;
  };
}

interface UserOption {
  id: string;
  name: string;
  employeeId: string;
  department: { name: string } | null;
}

interface AvailableAssetOption {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  serialNumber: string | null;
}

interface AvailableStockOption {
  id: string;
  name: string;
  sku: string;
  availableQuantity: number;
  uom: string;
}

interface Props {
  initialAllocations: AllocationRecord[];
  initialStockIssues: StockIssueRecord[];
  users: UserOption[];
  availableAssets: AvailableAssetOption[];
  availableStockItems: AvailableStockOption[];
  currentUser: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
  hideNavTabs?: boolean;
  defaultTab?: "ASSETS" | "CONSUMABLES";
  onlyMode?: "ASSETS" | "CONSUMABLES";
}

export function AssetAssignmentsClient({
  initialAllocations,
  initialStockIssues,
  users,
  availableAssets,
  availableStockItems,
  currentUser,
  hideNavTabs = false,
  defaultTab = "ASSETS",
  onlyMode,
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"ASSETS" | "CONSUMABLES">(
    onlyMode || defaultTab
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");

  // Assign Asset Modal
  const [isAssignAssetOpen, setIsAssignAssetOpen] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState(availableAssets[0]?.id || "");
  const [selectedUserId, setSelectedUserId] = useState(users[0]?.id || "");
  const [issueCondition, setIssueCondition] = useState("Brand new / Perfect working condition");
  const [accessories, setAccessories] = useState("Charger, power cable, laptop bag");
  const [handoverNotes, setHandoverNotes] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [isSubmittingAsset, setIsSubmittingAsset] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Return Asset Modal
  const [returningAllocation, setReturningAllocation] = useState<AllocationRecord | null>(null);
  const [returnCondition, setReturnCondition] = useState("GOOD");
  const [accessoriesReturned, setAccessoriesReturned] = useState("All accessories returned intact");
  const [damageOrMissing, setDamageOrMissing] = useState("");
  const [inspectionNotes, setInspectionNotes] = useState("");
  const [isRepairRequired, setIsRepairRequired] = useState(false);
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);

  // Issue Consumable Modal
  const [isIssueStockOpen, setIsIssueStockOpen] = useState(false);
  const [stockIssueItemId, setStockIssueItemId] = useState(availableStockItems[0]?.id || "");
  const [stockIssueUserId, setStockIssueUserId] = useState(users[0]?.id || "");
  const [stockIssueQty, setStockIssueQty] = useState(1);
  const [stockIssuePurpose, setStockIssuePurpose] = useState("");
  const [isSubmittingStock, setIsSubmittingStock] = useState(false);
  const [stockIssueError, setStockIssueError] = useState<string | null>(null);

  // Return Consumable Modal
  const [returningStockIssue, setReturningStockIssue] = useState<StockIssueRecord | null>(null);
  const [returnStockQty, setReturnStockQty] = useState(1);
  const [returnStockCondition, setReturnStockCondition] = useState("USABLE");
  const [isSubmittingStockReturn, setIsSubmittingStockReturn] = useState(false);

  // Filtered hardware allocations
  const filteredAllocations = useMemo(() => {
    return initialAllocations.filter((a) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        a.asset.name.toLowerCase().includes(q) ||
        a.asset.assetCode.toLowerCase().includes(q) ||
        a.user.name.toLowerCase().includes(q) ||
        a.user.employeeId.toLowerCase().includes(q) ||
        (a.asset.serialNumber && a.asset.serialNumber.toLowerCase().includes(q));

      const isCurrentActive = a.returnedAt === null;
      let matchesStatus = true;
      if (statusFilter === "ACTIVE") matchesStatus = isCurrentActive;
      else if (statusFilter === "RETURNED") matchesStatus = !isCurrentActive;

      return matchesSearch && matchesStatus;
    });
  }, [initialAllocations, searchQuery, statusFilter]);

  // Filtered consumable issues
  const filteredStockIssues = useMemo(() => {
    return initialStockIssues.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        s.stockItem.name.toLowerCase().includes(q) ||
        s.stockItem.sku.toLowerCase().includes(q) ||
        s.user.name.toLowerCase().includes(q) ||
        s.user.employeeId.toLowerCase().includes(q);

      let matchesStatus = true;
      if (statusFilter === "ACTIVE") matchesStatus = s.status === "ISSUED";
      else if (statusFilter === "RETURNED") matchesStatus = s.status === "RETURNED";

      return matchesSearch && matchesStatus;
    });
  }, [initialStockIssues, searchQuery, statusFilter]);

  // Handle Hardware Asset Assignment
  const handleAssignAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError(null);
    setIsSubmittingAsset(true);

    const res = await assignAssetAction({
      assetId: selectedAssetId,
      userId: selectedUserId,
      conditionOnIssue: issueCondition,
      accessories: accessories || undefined,
      handoverNotes: handoverNotes || undefined,
      expectedReturnDate: expectedReturnDate || undefined,
    });

    setIsSubmittingAsset(false);

    if (res.success) {
      setIsAssignAssetOpen(false);
      setHandoverNotes("");
      setExpectedReturnDate("");
      router.refresh();
    } else {
      setAssignError(res.error || "Failed to assign asset");
    }
  };

  // Handle Hardware Asset Return
  const handleReturnAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningAllocation) return;
    setReturnError(null);
    setIsSubmittingReturn(true);

    const res = await returnAssetRecordAction({
      allocationId: returningAllocation.id,
      conditionOnReturn: returnCondition,
      accessoriesReturned: accessoriesReturned || undefined,
      damageNotes: damageOrMissing || undefined,
      inspectionNotes: inspectionNotes || undefined,
      isRepairRequired,
    });

    setIsSubmittingReturn(false);

    if (res.success) {
      setReturningAllocation(null);
      setIsRepairRequired(false);
      setDamageOrMissing("");
      setInspectionNotes("");
      router.refresh();
    } else {
      setReturnError(res.error || "Failed to return asset");
    }
  };

  // Handle Consumable Stock Issue
  const handleIssueStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setStockIssueError(null);
    setIsSubmittingStock(true);

    const res = await issueStockConsumableAction({
      stockItemId: stockIssueItemId,
      userId: stockIssueUserId,
      quantity: Number(stockIssueQty),
      purpose: stockIssuePurpose || undefined,
    });

    setIsSubmittingStock(false);

    if (res.success) {
      setIsIssueStockOpen(false);
      setStockIssueQty(1);
      setStockIssuePurpose("");
      router.refresh();
    } else {
      setStockIssueError(res.error || "Failed to issue stock item");
    }
  };

  // Handle Consumable Stock Return
  const handleReturnStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningStockIssue) return;
    setIsSubmittingStockReturn(true);

    const res = await returnStockConsumableAction(
      returningStockIssue.id,
      Number(returnStockQty),
      `Returned in ${returnStockCondition} condition`
    );

    setIsSubmittingStockReturn(false);

    if (res.success) {
      setReturningStockIssue(null);
      router.refresh();
    } else {
      alert(res.error || "Failed to return stock");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      {!hideNavTabs && <AssetNavTabs />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                {onlyMode === "CONSUMABLES" ? "Consumables Issuing & Returns" : "Employee Custody & Handover"}
              </span>
              <span className="text-xs text-[#6B7280]">
                {activeTab === "ASSETS" ? `${filteredAllocations.length} allocations` : `${filteredStockIssues.length} issues`}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
              {onlyMode === "CONSUMABLES"
                ? "Stock Issuing & Employee Returns"
                : onlyMode === "ASSETS"
                ? "Asset Assignments & Equipment Returns"
                : "Asset Assignment & Employee Returns"}
            </h1>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {onlyMode === "CONSUMABLES"
                ? "Issue quantity-based consumable items (cables, peripherals, adapters) to staff, validate balances, and record returns."
                : "Issue serialized IT hardware to employees, track condition, and process returns with damage assessment."}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(!onlyMode || onlyMode === "ASSETS") && (
              <button
                onClick={() => setIsAssignAssetOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#006837] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
              >
                <Laptop className="w-3.5 h-3.5" />
                <span>Assign Hardware Asset</span>
              </button>
            )}

            {(!onlyMode || onlyMode === "CONSUMABLES") && (
              <button
                onClick={() => setIsIssueStockOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#004D29] text-xs font-semibold text-white hover:bg-[#004D29] transition-colors shadow-xs"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Issue Consumable Stock</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Toggle: Hardware vs Consumables (only if not restricted by onlyMode) */}
        {!onlyMode && (
          <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
            <button
              onClick={() => setActiveTab("ASSETS")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "ASSETS"
                  ? "bg-white text-[#006837] border border-[#A9D8BC] shadow-xs"
                  : "text-[#6B7280] hover:bg-white"
              }`}
            >
              <Laptop className="w-4 h-4" />
              <span>Individually Tracked Hardware ({initialAllocations.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("CONSUMABLES")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === "CONSUMABLES"
                  ? "bg-white text-[#006837] border border-[#A9D8BC] shadow-xs"
                  : "text-[#6B7280] hover:bg-white"
              }`}
            >
              <Boxes className="w-4 h-4" />
              <span>Quantity Consumables Issued ({initialStockIssues.length})</span>
            </button>
          </div>
        )}

        {/* Filters & Search */}
        <div className="bg-white p-4 rounded-xl border border-[#E5E7EB] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by employee name, ID, asset name, or serial number..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white placeholder-[#9CA3AF]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E5E7EB] text-xs text-[#111827] focus:outline-none focus:border-[#006837] bg-white font-medium"
          >
            <option value="ACTIVE">Currently Assigned / Issued</option>
            <option value="RETURNED">Historical Returns</option>
            <option value="ALL">All Records</option>
          </select>
        </div>

        {/* Tab 1: Hardware Allocations Table */}
        {activeTab === "ASSETS" && (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
            {filteredAllocations.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#6B7280]">
                <UserCheck className="w-10 h-10 text-[#9CA3AF] mx-auto mb-2 opacity-60" />
                <p className="font-bold text-[#111827] text-sm">No hardware assignments found</p>
                <p className="mt-1">Assign an available asset to an employee using the button above.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                      <th className="p-3 pl-4">Asset Code & Name</th>
                      <th className="p-3">Serial Number</th>
                      <th className="p-3">Assigned Employee</th>
                      <th className="p-3">Department</th>
                      <th className="p-3">Assigned Date</th>
                      <th className="p-3">Condition on Issue</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredAllocations.map((al) => {
                      const isActive = al.returnedAt === null;
                      return (
                        <tr key={al.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                          <td className="p-3 pl-4">
                            <div className="font-bold text-[#111827]">{al.asset.name}</div>
                            <div className="font-mono text-[10px] text-[#006837]">{al.asset.assetCode}</div>
                          </td>

                          <td className="p-3 font-mono text-[11px] text-[#6B7280]">
                            {al.asset.serialNumber || "-"}
                          </td>

                          <td className="p-3">
                            <div className="font-bold text-[#111827]">{al.user.name}</div>
                            <div className="text-[10px] text-[#6B7280] font-mono">{al.user.employeeId}</div>
                          </td>

                          <td className="p-3 text-[#6B7280] font-medium">
                            {al.user.department?.name || "-"}
                          </td>

                          <td className="p-3 text-[#6B7280]">
                            <div>{new Date(al.allocatedAt).toLocaleDateString()}</div>
                            {al.expectedReturnDate && (
                              <div className="text-[10px] text-[#9CA3AF]">
                                Due: {new Date(al.expectedReturnDate).toLocaleDateString()}
                              </div>
                            )}
                          </td>

                          <td className="p-3 text-[#6B7280]">
                            <div className="font-medium text-[#111827]">{al.conditionOnIssue || "-"}</div>
                            {al.accessories && (
                              <div className="text-[10px] text-[#6B7280] truncate max-w-[150px]">
                                Acc: {al.accessories}
                              </div>
                            )}
                          </td>

                          <td className="p-3 text-center">
                            {isActive ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
                                ASSIGNED
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F7F8FA] text-[#6B7280] border border-[#E5E7EB]">
                                RETURNED
                              </span>
                            )}
                          </td>

                          <td className="p-3 pr-4 text-right">
                            {isActive && (
                              <button
                                onClick={() => {
                                  setReturningAllocation(al);
                                  setReturnCondition("GOOD");
                                  setIsRepairRequired(false);
                                  setDamageOrMissing("");
                                  setInspectionNotes("");
                                  setReturnError(null);
                                }}
                                className="px-2.5 py-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-[11px] hover:bg-[#A9D8BC]/40 transition-colors flex items-center gap-1 ml-auto"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Process Return</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Consumables Issues Table */}
        {activeTab === "CONSUMABLES" && (
          <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xs overflow-hidden">
            {filteredStockIssues.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#6B7280]">
                <Boxes className="w-10 h-10 text-[#9CA3AF] mx-auto mb-2 opacity-60" />
                <p className="font-bold text-[#111827] text-sm">No consumable stock issues found</p>
                <p className="mt-1">Distribute peripherals or cables to staff using Issue Consumable Stock button.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB] text-[#6B7280] font-bold">
                      <th className="p-3 pl-4">Item & SKU</th>
                      <th className="p-3">Employee</th>
                      <th className="p-3 text-center">Issued Quantity</th>
                      <th className="p-3 text-center">Returned Qty</th>
                      <th className="p-3">Issued Date</th>
                      <th className="p-3">Purpose / Notes</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredStockIssues.map((issue) => {
                      const isFullyReturned = issue.status === "RETURNED";
                      return (
                        <tr key={issue.id} className="hover:bg-[#F7F8FA]/60 transition-colors">
                          <td className="p-3 pl-4">
                            <div className="font-bold text-[#111827]">{issue.stockItem.name}</div>
                            <div className="font-mono text-[10px] text-[#006837]">{issue.stockItem.sku}</div>
                          </td>

                          <td className="p-3">
                            <div className="font-bold text-[#111827]">{issue.user.name}</div>
                            <div className="text-[10px] text-[#6B7280] font-mono">{issue.user.employeeId}</div>
                          </td>

                          <td className="p-3 text-center font-bold text-[#111827]">
                            {issue.quantity} {issue.stockItem.uom}
                          </td>

                          <td className="p-3 text-center text-[#6B7280]">
                            {issue.returnedQuantity} {issue.stockItem.uom}
                          </td>

                          <td className="p-3 text-[#6B7280]">
                            {new Date(issue.issuedAt).toLocaleDateString()}
                          </td>

                          <td className="p-3 text-[#6B7280] max-w-xs truncate">
                            {issue.purpose || "-"}
                          </td>

                          <td className="p-3 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                isFullyReturned
                                  ? "bg-[#F7F8FA] text-[#6B7280] border-[#E5E7EB]"
                                  : "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]"
                              }`}
                            >
                              {issue.status}
                            </span>
                          </td>

                          <td className="p-3 pr-4 text-right">
                            {!isFullyReturned && (
                              <button
                                onClick={() => {
                                  setReturningStockIssue(issue);
                                  setReturnStockQty(issue.quantity - issue.returnedQuantity);
                                  setReturnStockCondition("USABLE");
                                }}
                                className="px-2.5 py-1 rounded bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] font-bold text-[11px] hover:bg-[#A9D8BC]/40 transition-colors"
                              >
                                Return to Stock
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Modal: Assign Hardware Asset */}
        {isAssignAssetOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Assign IT Hardware Asset</h3>
                  <p className="text-xs text-[#6B7280]">Assign a physical device to an active employee.</p>
                </div>
                <button onClick={() => setIsAssignAssetOpen(false)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAssignAsset} className="p-6 overflow-y-auto space-y-4 text-xs">
                {assignError && (
                  <div className="p-3 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] font-medium">
                    {assignError}
                  </div>
                )}

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Select Available Asset *</label>
                  {availableAssets.length === 0 ? (
                    <p className="text-xs text-[#DC2626] p-2 bg-[#FEF2F2] rounded border border-[#FECACA]">
                      No available assets found. All registered devices are currently assigned or in maintenance.
                    </p>
                  ) : (
                    <select
                      value={selectedAssetId}
                      onChange={(e) => setSelectedAssetId(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                    >
                      {availableAssets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.assetCode}) - {a.category} {a.serialNumber ? `• SN: ${a.serialNumber}` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Select Employee *</label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.employeeId}) {u.department ? `• ${u.department.name}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Condition on Handover *</label>
                  <input
                    type="text"
                    required
                    value={issueCondition}
                    onChange={(e) => setIssueCondition(e.target.value)}
                    placeholder="e.g. Brand new sealed / Pristine working condition"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Accessories Provided</label>
                  <input
                    type="text"
                    value={accessories}
                    onChange={(e) => setAccessories(e.target.value)}
                    placeholder="e.g. 65W Power adapter, carry sleeve, USB mouse"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Expected Return Date (if temporary / project)</label>
                  <input
                    type="date"
                    value={expectedReturnDate}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Handover Notes</label>
                  <textarea
                    rows={2}
                    value={handoverNotes}
                    onChange={(e) => setHandoverNotes(e.target.value)}
                    placeholder="Physical receipt signed, acknowledgement details..."
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAssignAssetOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-[#6B7280] font-semibold hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingAsset || availableAssets.length === 0}
                    className="px-5 py-2 rounded-lg bg-[#006837] text-white font-bold hover:bg-[#004D29] transition-colors disabled:opacity-50"
                  >
                    {isSubmittingAsset ? "Assigning..." : "Confirm Handover"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Process Asset Return & Inspection */}
        {returningAllocation && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Process Asset Return</h3>
                  <p className="text-xs text-[#6B7280]">
                    {returningAllocation.asset.name} ({returningAllocation.asset.assetCode}) from {returningAllocation.user.name}
                  </p>
                </div>
                <button onClick={() => setReturningAllocation(null)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReturnAsset} className="p-6 overflow-y-auto space-y-4 text-xs">
                {returnError && (
                  <div className="p-3 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] font-medium">
                    {returnError}
                  </div>
                )}

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Return Inspection Condition *</label>
                  <select
                    value={returnCondition}
                    onChange={(e) => setReturnCondition(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    <option value="EXCELLENT">EXCELLENT (Flawless condition)</option>
                    <option value="GOOD">GOOD (Normal minor wear & tear)</option>
                    <option value="FAIR">FAIR (Functional with visible wear)</option>
                    <option value="DAMAGED">DAMAGED (Hardware failure / physical damage)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Accessories Check</label>
                  <input
                    type="text"
                    value={accessoriesReturned}
                    onChange={(e) => setAccessoriesReturned(e.target.value)}
                    placeholder="All accessories returned, or note any missing items"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Inspection Notes</label>
                  <textarea
                    rows={2}
                    value={inspectionNotes}
                    onChange={(e) => setInspectionNotes(e.target.value)}
                    placeholder="Screen, keyboard, ports, battery condition check..."
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                {/* Repair Required Checkbox */}
                <div className="p-3.5 rounded-xl border border-[#FECACA] bg-[#FFFBEB] space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-[#B45309]">
                    <input
                      type="checkbox"
                      checked={isRepairRequired}
                      onChange={(e) => setIsRepairRequired(e.target.checked)}
                      className="w-4 h-4 rounded text-[#B45309] focus:ring-[#B45309]"
                    />
                    <span>Hardware Damage / Requires Maintenance or Repair</span>
                  </label>
                  <p className="text-[11px] text-[#6B7280] pl-6">
                    Checking this routes the asset directly to <strong className="text-[#111827]">UNDER_MAINTENANCE</strong> instead of returning it to the available pool.
                  </p>

                  {isRepairRequired && (
                    <div className="pl-6 pt-2">
                      <label className="font-bold text-[#111827] block mb-1">Damage Description *</label>
                      <input
                        type="text"
                        required
                        value={damageOrMissing}
                        onChange={(e) => setDamageOrMissing(e.target.value)}
                        placeholder="e.g. Cracked LCD panel, liquid ingress, broken hinge"
                        className="w-full p-2 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#B45309] outline-none bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReturningAllocation(null)}
                    className="px-4 py-2 rounded-lg border border-[#E5E7EB] text-[#6B7280] font-semibold hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReturn}
                    className="px-5 py-2 rounded-lg bg-[#006837] text-white font-bold hover:bg-[#004D29] transition-colors"
                  >
                    {isSubmittingReturn ? "Processing..." : "Confirm Return"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Issue Consumable Stock */}
        {isIssueStockOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Issue Stock Consumable</h3>
                  <p className="text-xs text-[#6B7280]">Distribute peripherals or cables to staff.</p>
                </div>
                <button onClick={() => setIsIssueStockOpen(false)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {stockIssueError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-xs font-medium">
                  {stockIssueError}
                </div>
              )}

              <form onSubmit={handleIssueStock} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#111827] block mb-1">Select Consumable Item *</label>
                  <select
                    value={stockIssueItemId}
                    onChange={(e) => setStockIssueItemId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    {availableStockItems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.sku}) - {s.availableQuantity} {s.uom} available
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Select Employee *</label>
                  <select
                    value={stockIssueUserId}
                    onChange={(e) => setStockIssueUserId(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.employeeId})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Issue Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={stockIssueQty}
                    onChange={(e) => setStockIssueQty(parseInt(e.target.value) || 1)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Purpose / Handover Notes</label>
                  <input
                    type="text"
                    value={stockIssuePurpose}
                    onChange={(e) => setStockIssuePurpose(e.target.value)}
                    placeholder="e.g. Workstation setup for new hire"
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsIssueStockOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] font-semibold text-[#6B7280] hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingStock}
                    className="px-4 py-1.5 rounded-lg bg-[#006837] font-bold text-white hover:bg-[#004D29] transition-colors"
                  >
                    {isSubmittingStock ? "Issuing..." : "Confirm Issue"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Return Consumable to Stock */}
        {returningStockIssue && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">Return Consumable Stock</h3>
                  <p className="text-xs text-[#6B7280]">
                    {returningStockIssue.stockItem.name} from {returningStockIssue.user.name}
                  </p>
                </div>
                <button onClick={() => setReturningStockIssue(null)} className="p-1 rounded-md text-[#6B7280] hover:bg-[#F7F8FA]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReturnStock} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#111827] block mb-1">
                    Return Quantity ({returningStockIssue.stockItem.uom})
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={returningStockIssue.quantity - returningStockIssue.returnedQuantity}
                    required
                    value={returnStockQty}
                    onChange={(e) => setReturnStockQty(parseInt(e.target.value) || 1)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#111827] block mb-1">Item Usability Condition *</label>
                  <select
                    value={returnStockCondition}
                    onChange={(e) => setReturnStockCondition(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none bg-white font-medium"
                  >
                    <option value="USABLE">Usable (Return to Available Stock Pool)</option>
                    <option value="USED">Consumable Used Up / Depleted (Do not return to stock)</option>
                  </select>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReturningStockIssue(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] font-semibold text-[#6B7280] hover:bg-[#F7F8FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingStockReturn}
                    className="px-4 py-1.5 rounded-lg bg-[#006837] font-bold text-white hover:bg-[#004D29] transition-colors"
                  >
                    {isSubmittingStockReturn ? "Processing..." : "Confirm Return"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
