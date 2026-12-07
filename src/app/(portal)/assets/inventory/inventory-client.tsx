"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Boxes,
  Search,
  Plus,
  Truck,
  CheckCircle2,
  Clock,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  Building,
  UserCheck,
  UserMinus,
  FileText,
  History,
  QrCode,
  ShieldAlert,
  ArrowRight,
  Filter,
} from "lucide-react";
import {
  AssetCategory,
  AssetLocationType,
  AssetDeliveryStatus,
  AssetStockStatus,
  AssetSource,
} from "@/types/assets";
import {
  confirmAssetDeliveryAction,
  addExistingStockAction,
  allocateAssetAction,
  returnAssetAction,
  lookupAssetByCodeAction,
} from "@/actions/assets";

interface AssetItem {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  serialNumber?: string | null;
  source: AssetSource;
  locationType: AssetLocationType;
  stockStatus: AssetStockStatus;
  deliveryStatus: AssetDeliveryStatus;
  purchaseCost?: number | null;
  vendor?: string | null;
  invoiceNumber?: string | null;
  purchaseDate?: Date | string | null;
  warrantyExpiry?: Date | string | null;
  specifications?: string | null;
  branch: { name: string; code: string } | null;
  assignedTo: { name: string; employeeId: string } | null;
  ticket?: { ticketNumber: string; paymentRef: string | null } | null;
}

interface StaffOption {
  id: string;
  name: string;
  employeeId: string;
  branchId: string | null;
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
    branchId: string | null;
  };
  initialAssets: AssetItem[];
  branches: { id: string; name: string; code: string }[];
  staffList: StaffOption[];
}

export function AssetInventoryClient({
  user,
  initialAssets,
  branches,
  staffList,
}: Props) {
  const router = useRouter();
  const [assets, setAssets] = useState<AssetItem[]>(initialAssets);
  const [locationFilter, setLocationFilter] = useState<string>("ALL");
  const [deliveryFilter, setDeliveryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Search Lookup Result Modal
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Add Existing Stock Modal State
  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [newStockName, setNewStockName] = useState("");
  const [newStockCategory, setNewStockCategory] = useState<AssetCategory>(AssetCategory.LAPTOP);
  const [newStockSerial, setNewStockSerial] = useState("");
  const [newStockLocation, setNewStockLocation] = useState<AssetLocationType>(AssetLocationType.BRANCH);
  const [newStockBranchId, setNewStockBranchId] = useState(branches[0]?.id || "");
  const [newStockCost, setNewStockCost] = useState<number>(0);
  const [newStockVendor, setNewStockVendor] = useState("");
  const [newStockInvoice, setNewStockInvoice] = useState("");
  const [newStockWarranty, setNewStockWarranty] = useState("");
  const [newStockSpecs, setNewStockSpecs] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Allocation Modal State
  const [allocatingAsset, setAllocatingAsset] = useState<AssetItem | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [allocationCondition, setAllocationCondition] = useState("Brand new / Perfect working condition");
  const [isAllocating, setIsAllocating] = useState(false);

  // Fast Universal Asset Code Search
  const handleUniversalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setLookupError(null);

    const res = await lookupAssetByCodeAction(searchQuery.trim());
    setIsSearching(false);

    if (res.success && res.data) {
      setLookupResult(res.data);
    } else {
      setLookupError(res.error || "No asset found with this code");
    }
  };

  // Confirm Receipt at Destination
  const handleConfirmReceipt = async (assetId: string) => {
    const res = await confirmAssetDeliveryAction(assetId);
    if (res.success) {
      setAssets((prev) =>
        prev.map((a) =>
          a.id === assetId
            ? { ...a, deliveryStatus: AssetDeliveryStatus.RECEIVED }
            : a
        )
      );
      router.refresh();
    }
  };

  // Add Existing Stock (Inwarding)
  const handleAddStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdding(true);

    const res = await addExistingStockAction({
      name: newStockName,
      category: newStockCategory,
      serialNumber: newStockSerial || undefined,
      locationType: newStockLocation,
      branchId: newStockLocation === AssetLocationType.BRANCH ? newStockBranchId : null,
      purchaseCost: newStockCost,
      vendor: newStockVendor || undefined,
      invoiceNumber: newStockInvoice || undefined,
      warrantyExpiry: newStockWarranty || undefined,
      specifications: newStockSpecs || undefined,
    });

    setIsAdding(false);

    if (res.success && res.data) {
      setIsAddStockOpen(false);
      setNewStockName("");
      setNewStockSerial("");
      router.refresh();
    }
  };

  // Custodian Allocation
  const handleAllocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocatingAsset || !selectedStaffId) return;

    setIsAllocating(true);
    const res = await allocateAssetAction({
      assetId: allocatingAsset.id,
      userId: selectedStaffId,
      conditionOnIssue: allocationCondition,
    });
    setIsAllocating(false);

    if (res.success) {
      setAllocatingAsset(null);
      setSelectedStaffId("");
      router.refresh();
    }
  };

  // Return Asset to Pool
  const handleReturnAsset = async (assetId: string) => {
    if (!confirm("Return this asset to the available branch inventory pool?")) return;
    const res = await returnAssetAction(assetId, "Returned to inventory pool");
    if (res.success) {
      router.refresh();
    }
  };

  const filteredAssets = assets.filter((asset) => {
    // Location filter
    if (locationFilter !== "ALL") {
      if (locationFilter === "BRANCH" && asset.locationType !== AssetLocationType.BRANCH) return false;
      if (locationFilter === "HO" && asset.locationType !== AssetLocationType.HEAD_OFFICE) return false;
      if (locationFilter === "OTHER" && (asset.locationType === AssetLocationType.BRANCH || asset.locationType === AssetLocationType.HEAD_OFFICE)) return false;
    }

    // Delivery Area filter
    if (deliveryFilter !== "ALL") {
      if (deliveryFilter === "RECEIVED" && asset.deliveryStatus !== AssetDeliveryStatus.RECEIVED) return false;
      if (deliveryFilter === "MOVED" && asset.deliveryStatus !== AssetDeliveryStatus.MOVED) return false;
      if (deliveryFilter === "UNMOVED" && asset.deliveryStatus !== AssetDeliveryStatus.UNMOVED) return false;
    }

    // Text Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCode = asset.assetCode.toLowerCase().includes(q);
      const matchName = asset.name.toLowerCase().includes(q);
      const matchSerial = asset.serialNumber?.toLowerCase().includes(q);
      const matchBranch = asset.branch?.name.toLowerCase().includes(q);
      const matchCustodian = asset.assignedTo?.name.toLowerCase().includes(q);
      return matchCode || matchName || matchSerial || matchBranch || matchCustodian;
    }

    return true;
  });

  const getCategoryIcon = (cat: AssetCategory) => {
    switch (cat) {
      case "LAPTOP":
        return <Laptop className="w-4 h-4 text-blue-500" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-500" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-500" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-500" />;
      default:
        return <Package className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Top Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 p-4 sm:p-6 rounded-2xl shadow-xl">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Final Stock Ledger
                </span>
                <span className="text-xs text-slate-400">Delivery Area & Custodian Register</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                <Boxes className="w-7 h-7 text-emerald-400" />
                Hardware Inventory & Delivery Area
              </h1>
              <p className="text-sm text-slate-400">
                Track physical arrival status (Received / Moved / Unmoved), inward legacy equipment, and look up any Asset Code instantly.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAddStockOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs border border-slate-700 shadow transition-all"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                Add Existing Stock
              </button>
            </div>
          </div>

          {/* Universal Asset Code Fast Search Bar */}
          <div className="bg-slate-900/80 border border-indigo-500/30 p-4 rounded-2xl shadow-lg">
            <form onSubmit={handleUniversalSearch} className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by Asset Code (e.g. APX-TNJ-LAP-001) or Serial Number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-md shadow-indigo-600/30 transition-all"
              >
                {isSearching ? "Searching..." : "Instant Code Lookup"}
              </button>
            </form>

            {lookupError && (
              <p className="text-red-400 text-xs mt-2 pl-2">{lookupError}</p>
            )}
          </div>

          {/* Delivery Area Status & Location Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
            {/* Location Breakdown Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: "ALL", label: "All Stock" },
                { id: "BRANCH", label: "Branch Wise" },
                { id: "HO", label: "Head Office (HO)" },
                { id: "OTHER", label: "Back Office / Admin" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setLocationFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 ${locationFilter === tab.id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Delivery Area Tabs (Manager Spreadsheet) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5" /> Delivery:
              </span>
              {[
                { id: "ALL", label: "All" },
                { id: "RECEIVED", label: "Received Stock" },
                { id: "MOVED", label: "Moved (In-Transit)" },
                { id: "UNMOVED", label: "Unmoved" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setDeliveryFilter(tab.id)}
                  className={`px-2.5 py - 1 rounded - lg text - xs font - medium transition - all ${deliveryFilter === tab.id
                      ? "bg-slate-700 text-white border border-slate-600"
                      : "text-slate-400 hover:text-slate-200"
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Assets Grid */}
          {filteredAssets.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/40 rounded-2xl border border-slate-800/80">
              <Boxes className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-white">No Assets in Selected View</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Try adjusting your location or delivery filter, or add existing hardware to stock.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="bg-slate-900/70 border border-slate-800 hover:border-slate-700 p-5 rounded-2xl shadow-sm space-y-3 transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800/60 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-slate-800 border border-slate-700">
                          {getCategoryIcon(asset.category)}
                        </div>
                        <div>
                          <span className="font-mono text-xs font-bold text-indigo-400 block">
                            {asset.assetCode}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {asset.source === "NEW_PURCHASE" ? "New Procurement" : "Existing Inward"}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${asset.deliveryStatus === "RECEIVED"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : asset.deliveryStatus === "MOVED"
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                          }`}
                      >
                        {asset.deliveryStatus === "RECEIVED"
                          ? "Received"
                          : asset.deliveryStatus === "MOVED"
                            ? "Moved (Transit)"
                            : "Unmoved"}
                      </span>
                    </div>

                    {/* Details */}
                    <div className="pt-2 space-y-1.5 text-xs">
                      <h4 className="font-semibold text-white line-clamp-1">{asset.name}</h4>
                      {asset.serialNumber && (
                        <p className="text-slate-400 text-[11px] font-mono">
                          S/N: {asset.serialNumber}
                        </p>
                      )}

                      <div className="flex items-center gap-1.5 text-slate-300">
                        <Building className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        <span>
                          {asset.branch ? `${asset.branch.code} - ${asset.branch.name}` : asset.locationType}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-slate-800/40">
                        <span>Custodian:</span>
                        <span
                          className={`font-medium ${asset.assignedTo ? "text-indigo-300" : "text-emerald-400"
                            }`}
                        >
                          {asset.assignedTo ? `${asset.assignedTo.name}` : "Available in Pool"}
                        </span>
                      </div>

                      {asset.purchaseCost !== null && (
                        <div className="flex items-center justify-between text-slate-400">
                          <span>Valuation:</span>
                          <span className="font-semibold text-slate-200">
                            ₹{(asset.purchaseCost || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-slate-800/60 flex items-center gap-2">
                    {asset.deliveryStatus === "MOVED" && (
                      <button
                        onClick={() => handleConfirmReceipt(asset.id)}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium border border-emerald-500/30 transition-all flex items-center justify-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirm Received
                      </button>
                    )}

                    {asset.deliveryStatus === "RECEIVED" && !asset.assignedTo && (
                      <button
                        onClick={() => {
                          setAllocatingAsset(asset);
                          setSelectedStaffId(staffList[0]?.id || "");
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs font-medium border border-indigo-500/30 transition-all flex items-center justify-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Issue to Staff
                      </button>
                    )}

                    {asset.assignedTo && (
                      <button
                        onClick={() => handleReturnAsset(asset.id)}
                        className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition-all flex items-center justify-center gap-1"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        Return to Pool
                      </button>
                    )}

                    <button
                      onClick={async () => {
                        const res = await lookupAssetByCodeAction(asset.assetCode);
                        if (res.success && res.data) setLookupResult(res.data);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white text-xs"
                      title="View full audit trail"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Universal Lookup Result Modal */}
          {lookupResult && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl max-w-lg w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-indigo-400" />
                    <div>
                      <h3 className="text-base font-bold text-white font-mono">
                        {lookupResult.assetCode}
                      </h3>
                      <p className="text-[11px] text-slate-400">{lookupResult.name}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setLookupResult(null)}
                    className="text-slate-400 hover:text-white text-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  <div>
                    <span className="text-slate-500 block">Category</span>
                    <span className="text-white font-medium">{lookupResult.category}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Location</span>
                    <span className="text-white font-medium">
                      {lookupResult.branch ? `${lookupResult.branch.code} - ${lookupResult.branch.name}` : lookupResult.locationType}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Current Custodian</span>
                    <span className="text-indigo-300 font-medium">
                      {lookupResult.assignedTo ? `${lookupResult.assignedTo.name} (${lookupResult.assignedTo.employeeId})` : "Branch Pool"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Purchase Cost</span>
                    <span className="text-emerald-400 font-medium">
                      ₹{(lookupResult.purchaseCost || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Delivery Status</span>
                    <span className="text-white font-medium">{lookupResult.deliveryStatus}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Vendor / Invoice</span>
                    <span className="text-white font-medium">
                      {lookupResult.vendor || "N/A"} ({lookupResult.invoiceNumber || "N/A"})
                    </span>
                  </div>
                </div>

                {/* Movement Audit Trail */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-indigo-400" />
                    Movement & Delivery History
                  </h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {lookupResult.movements?.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No movement entries recorded.</p>
                    ) : (
                      lookupResult.movements?.map((m: any) => (
                        <div
                          key={m.id}
                          className="p-2 rounded-lg bg-slate-950/40 border border-slate-800 text-[11px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between text-slate-300">
                            <span>
                              {m.fromLocation} &rarr; {m.toLocation}
                            </span>
                            <span className="text-slate-500">
                              {new Date(m.createdAt).toLocaleDateString("en-IN")}
                            </span>
                          </div>
                          {m.remarks && <p className="text-slate-400">{m.remarks}</p>}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-right">
                  <button
                    onClick={() => setLookupResult(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add Existing Stock Modal */}
          {isAddStockOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Plus className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-base font-bold text-white">Inward Existing Stock</h3>
                  </div>
                  <button
                    onClick={() => setIsAddStockOpen(false)}
                    className="text-slate-400 hover:text-white text-sm"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleAddStockSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Asset Name / Model <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. HP LaserJet Pro M404n"
                      value={newStockName}
                      onChange={(e) => setNewStockName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">Category</label>
                      <select
                        value={newStockCategory}
                        onChange={(e) => setNewStockCategory(e.target.value as AssetCategory)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value={AssetCategory.LAPTOP}>Laptop</option>
                        <option value={AssetCategory.PRINTER}>Printer</option>
                        <option value={AssetCategory.MOBILE}>Mobile</option>
                        <option value={AssetCategory.ACCESSORY}>Accessory</option>
                        <option value={AssetCategory.OTHER}>Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">Serial Number</label>
                      <input
                        type="text"
                        placeholder="e.g. VNB3M09182"
                        value={newStockSerial}
                        onChange={(e) => setNewStockSerial(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">Office Location</label>
                      <select
                        value={newStockLocation}
                        onChange={(e) => setNewStockLocation(e.target.value as AssetLocationType)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                      >
                        <option value={AssetLocationType.BRANCH}>Branch</option>
                        <option value={AssetLocationType.HEAD_OFFICE}>Head Office (HO)</option>
                        <option value={AssetLocationType.BACK_OFFICE}>Back Office</option>
                        <option value={AssetLocationType.ADMINISTRATIVE}>Administrative</option>
                        <option value={AssetLocationType.CHENNAI_OFFICE}>Chennai Office</option>
                      </select>
                    </div>
                    {newStockLocation === AssetLocationType.BRANCH && (
                      <div>
                        <label className="block text-slate-300 font-medium mb-1">Branch</label>
                        <select
                          value={newStockBranchId}
                          onChange={(e) => setNewStockBranchId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                        >
                          {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.code} - {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">Original Cost (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={newStockCost}
                        onChange={(e) => setNewStockCost(parseFloat(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-medium mb-1">Vendor Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Redington India"
                        value={newStockVendor}
                        onChange={(e) => setNewStockVendor(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsAddStockOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAdding}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium shadow-md transition-all disabled:opacity-50"
                    >
                      {isAdding ? "Inwarding..." : "Add to Stock & Generate Code"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Staff Allocation Modal */}
          {allocatingAsset && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl max-w-md w-full p-4 sm:p-6 max-h-[92dvh] overflow-y-auto shadow-2xl space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-indigo-400" />
                  Issue Asset to Staff Custodian
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  Asset: {allocatingAsset.assetCode} ({allocatingAsset.name})
                </p>

                <form onSubmit={handleAllocateSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Select Staff Member <span className="text-red-400">*</span>
                    </label>
                    <select
                      required
                      value={selectedStaffId}
                      onChange={(e) => setSelectedStaffId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">-- Choose Employee --</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.employeeId})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Condition on Issue
                    </label>
                    <input
                      type="text"
                      value={allocationCondition}
                      onChange={(e) => setAllocationCondition(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                    <button
                      type="button"
                      onClick={() => setAllocatingAsset(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAllocating || !selectedStaffId}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md disabled:opacity-50"
                    >
                      {isAllocating ? "Issuing..." : "Confirm Handover"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
        );
}
