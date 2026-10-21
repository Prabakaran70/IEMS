"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Boxes,
  Search,
  Plus,
  Truck,
  Building,
  UserCheck,
  UserMinus,
  CheckCircle2,
  Laptop,
  Printer,
  Smartphone,
  Headphones,
  Package,
  History,
  QrCode,
} from "lucide-react";
import {
  AssetCategory,
  AssetLocationType,
  AssetDeliveryStatus,
} from "@/types/assets";
import {
  confirmAssetDeliveryAction,
  allocateAssetAction,
  returnAssetAction,
  addExistingStockAction,
  lookupAssetByCodeAction,
} from "@/actions/assets";

interface AssetItem {
  id: string;
  assetCode: string;
  serialNumber: string | null;
  name: string;
  category: AssetCategory;
  locationType: AssetLocationType;
  stockStatus: string;
  deliveryStatus: AssetDeliveryStatus;
  source: string;
  purchaseCost: number | null;
  assignedAt: Date | string | null;
  branch: { name: string; code: string } | null;
  assignedTo: { id: string; name: string; employeeId: string } | null;
}

interface StaffMember {
  id: string;
  name: string;
  employeeId: string;
  branchId: string | null;
}

interface Props {
  user: {
    id: string;
    name?: string | null;
    employeeId: string;
    roleLevel: string;
    branchId: string | null;
  };
  initialAssets: AssetItem[];
  branches: { id: string; name: string; code: string }[];
  staffList: StaffMember[];
}

export function AssetInventoryClient({
  initialAssets,
  branches,
  staffList,
}: Props) {
  const router = useRouter();
  const [assets] = useState<AssetItem[]>(initialAssets);
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState<string>("ALL");
  const [deliveryFilter, setDeliveryFilter] = useState<string>("ALL");

  // Fast Lookup Modal State
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Inward Existing Stock Modal State
  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [newStockName, setNewStockName] = useState("");
  const [newStockCategory, setNewStockCategory] = useState<AssetCategory>(
    AssetCategory.LAPTOP
  );
  const [newStockSerial, setNewStockSerial] = useState("");
  const [newStockLocation, setNewStockLocation] = useState<AssetLocationType>(
    AssetLocationType.HEAD_OFFICE
  );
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
  const [allocationCondition, setAllocationCondition] = useState("Good");
  const [isAllocating, setIsAllocating] = useState(false);

  // Quick Instant Lookup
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
      setLookupError(res.error || "No asset found with this identifier");
    }
  };

  // Receipt Confirmation
  const handleConfirmReceipt = async (assetId: string) => {
    const res = await confirmAssetDeliveryAction(assetId, "Confirmed physically received");
    if (res.success) {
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
    if (locationFilter !== "ALL") {
      if (locationFilter === "BRANCH" && asset.locationType !== AssetLocationType.BRANCH) return false;
      if (locationFilter === "HO" && asset.locationType !== AssetLocationType.HEAD_OFFICE) return false;
      if (locationFilter === "OTHER" && (asset.locationType === AssetLocationType.BRANCH || asset.locationType === AssetLocationType.HEAD_OFFICE)) return false;
    }

    if (deliveryFilter !== "ALL") {
      if (deliveryFilter === "RECEIVED" && asset.deliveryStatus !== AssetDeliveryStatus.RECEIVED) return false;
      if (deliveryFilter === "MOVED" && asset.deliveryStatus !== AssetDeliveryStatus.MOVED) return false;
      if (deliveryFilter === "UNMOVED" && asset.deliveryStatus !== AssetDeliveryStatus.UNMOVED) return false;
    }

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
        return <Laptop className="w-4 h-4 text-blue-600" />;
      case "PRINTER":
        return <Printer className="w-4 h-4 text-purple-600" />;
      case "MOBILE":
        return <Smartphone className="w-4 h-4 text-emerald-600" />;
      case "ACCESSORY":
        return <Headphones className="w-4 h-4 text-amber-600" />;
      default:
        return <Package className="w-4 h-4 text-neutral-600" />;
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Hardware Inventory & Delivery Area
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Physical arrival tracking &bull; Delivery status register &bull; Custodian allocation &bull; Fast asset code search
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddStockOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#087443] text-white hover:bg-[#075B36] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#F5D000]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Existing Stock
          </button>
        </div>
      </div>

      {/* Universal Asset Code Fast Search Bar */}
      <div className="bg-white border border-neutral-200 rounded-md p-3 shadow-2xs">
        <form onSubmit={handleUniversalSearch} className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Asset Code (e.g. APX-TNJ-LAP-001), Serial Number, Branch, Custodian..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-md border border-neutral-200 bg-white text-xs font-mono text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-neutral-400"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="w-full sm:w-auto px-4 py-1.5 rounded-md bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold shadow-xs transition-colors shrink-0"
          >
            {isSearching ? "Searching..." : "Instant Code Lookup"}
          </button>
        </form>

        {lookupError && (
          <p className="text-rose-600 font-mono text-xs mt-2 pl-1">{lookupError}</p>
        )}
      </div>

      {/* Delivery Area Status & Location Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-2">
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
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                locationFilter === tab.id
                  ? "bg-[#087443] text-white shadow-xs"
                  : "bg-white text-neutral-700 hover:bg-neutral-50 border border-neutral-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Delivery Area Tabs */}
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-neutral-500 font-mono flex items-center gap-1 text-[11px] mr-1">
            <Truck className="w-3.5 h-3.5" /> Delivery:
          </span>
          {[
            { id: "ALL", label: "All" },
            { id: "RECEIVED", label: "Received Stock" },
            { id: "MOVED", label: "Moved (Transit)" },
            { id: "UNMOVED", label: "Unmoved" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setDeliveryFilter(tab.id)}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                deliveryFilter === tab.id
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Assets Grid */}
      {filteredAssets.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-md border border-neutral-200 shadow-2xs">
          <Boxes className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-neutral-900 font-sans">No Assets in Selected View</h3>
          <p className="text-xs text-neutral-500 font-mono mt-1 max-w-sm mx-auto">
            Try adjusting your location or delivery filter, or add existing hardware to stock.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredAssets.map((asset) => (
            <div
              key={asset.id}
              className="bg-white border border-neutral-200 hover:border-neutral-300 p-4 rounded-md shadow-2xs transition-colors space-y-2.5 flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-md bg-neutral-100 border border-neutral-200">
                      {getCategoryIcon(asset.category)}
                    </div>
                    <div>
                      <span className="font-mono text-xs font-bold text-neutral-900 block">
                        {asset.assetCode}
                      </span>
                      <span className="text-[10px] text-neutral-500 font-mono">
                        {asset.source === "NEW_PURCHASE" ? "New Procurement" : "Existing Inward"}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border font-mono ${
                      asset.deliveryStatus === "RECEIVED"
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : asset.deliveryStatus === "MOVED"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-neutral-100 text-neutral-700 border-neutral-200"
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
                <div className="pt-1.5 space-y-1 text-xs">
                  <h4 className="font-semibold text-neutral-900 line-clamp-1">{asset.name}</h4>
                  {asset.serialNumber && (
                    <p className="text-neutral-500 text-[11px] font-mono">
                      S/N: {asset.serialNumber}
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 text-neutral-700">
                    <Building className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                    <span>
                      {asset.branch ? `${asset.branch.code} - ${asset.branch.name}` : asset.locationType}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-neutral-600 pt-1 border-t border-neutral-100 text-[11px]">
                    <span className="font-mono uppercase text-neutral-400">Custodian:</span>
                    <span
                      className={`font-medium ${
                        asset.assignedTo ? "text-neutral-900 font-semibold" : "text-[#087443] font-bold"
                      }`}
                    >
                      {asset.assignedTo ? `${asset.assignedTo.name}` : "Available in Pool"}
                    </span>
                  </div>

                  {asset.purchaseCost !== null && (
                    <div className="flex items-center justify-between text-neutral-600 text-[11px]">
                      <span className="font-mono uppercase text-neutral-400">Valuation:</span>
                      <span className="font-semibold font-mono text-neutral-900">
                        ₹{(asset.purchaseCost || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2.5 border-t border-neutral-100 flex items-center gap-2">
                {asset.deliveryStatus === "MOVED" && (
                  <button
                    onClick={() => handleConfirmReceipt(asset.id)}
                    className="flex-1 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition-colors flex items-center justify-center gap-1"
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
                    className="flex-1 py-1 rounded-md bg-[#087443] hover:bg-[#075B36] text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Issue to Staff
                  </button>
                )}

                {asset.assignedTo && (
                  <button
                    onClick={() => handleReturnAsset(asset.id)}
                    className="flex-1 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors flex items-center justify-center gap-1"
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
                  className="px-2 py-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 hover:text-neutral-900 text-xs transition-colors"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#087443]" />
                <div>
                  <h3 className="text-base font-bold text-neutral-900 font-mono">
                    {lookupResult.assetCode}
                  </h3>
                  <p className="text-[11px] text-neutral-500">{lookupResult.name}</p>
                </div>
              </div>
              <button
                onClick={() => setLookupResult(null)}
                className="text-neutral-400 hover:text-neutral-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#F7F9F8] p-3 rounded-md border border-neutral-200 font-mono">
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Category:</span>
                <span className="text-neutral-900 font-medium">{lookupResult.category}</span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Location:</span>
                <span className="text-neutral-900 font-medium">
                  {lookupResult.branch ? `${lookupResult.branch.code} - ${lookupResult.branch.name}` : lookupResult.locationType}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Current Custodian:</span>
                <span className="text-neutral-900 font-bold">
                  {lookupResult.assignedTo ? `${lookupResult.assignedTo.name} (${lookupResult.assignedTo.employeeId})` : "Branch Pool"}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Purchase Cost:</span>
                <span className="text-[#087443] font-bold">
                  ₹{(lookupResult.purchaseCost || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Delivery Status:</span>
                <span className="text-neutral-900 font-medium">{lookupResult.deliveryStatus}</span>
              </div>
              <div>
                <span className="text-neutral-500 block text-[10px] uppercase">Vendor / Invoice:</span>
                <span className="text-neutral-900 font-medium truncate block">
                  {lookupResult.vendor || "N/A"} ({lookupResult.invoiceNumber || "N/A"})
                </span>
              </div>
            </div>

            {/* Movement Audit Trail */}
            <div>
              <h4 className="text-xs font-bold text-neutral-900 uppercase font-mono tracking-tight mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#087443]" />
                Movement & Delivery History
              </h4>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {lookupResult.movements?.length === 0 ? (
                  <p className="text-[11px] text-neutral-500 font-mono">No movement entries recorded.</p>
                ) : (
                  lookupResult.movements?.map((m: any) => (
                    <div
                      key={m.id}
                      className="p-2 rounded-md bg-[#F7F9F8] border border-neutral-200 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-neutral-800 font-medium">
                        <span>
                          {m.fromLocation} &rarr; {m.toLocation}
                        </span>
                        <span className="text-neutral-500 font-mono">
                          {new Date(m.createdAt).toLocaleDateString("en-IN")}
                        </span>
                      </div>
                      {m.remarks && <p className="text-neutral-600 text-[10px]">{m.remarks}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-200 text-right">
              <button
                onClick={() => setLookupResult(null)}
                className="px-4 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Existing Stock Modal */}
      {isAddStockOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#087443]" />
                <h3 className="text-base font-bold text-neutral-900 font-sans">
                  Inward Existing Stock
                </h3>
              </div>
              <button
                onClick={() => setIsAddStockOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddStockSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Asset Name / Model <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HP LaserJet Pro M404n"
                  value={newStockName}
                  onChange={(e) => setNewStockName(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Category</label>
                  <select
                    value={newStockCategory}
                    onChange={(e) => setNewStockCategory(e.target.value as AssetCategory)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  >
                    <option value={AssetCategory.LAPTOP}>Laptop</option>
                    <option value={AssetCategory.PRINTER}>Printer</option>
                    <option value={AssetCategory.MOBILE}>Mobile</option>
                    <option value={AssetCategory.ACCESSORY}>Accessory</option>
                    <option value={AssetCategory.OTHER}>Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Serial Number</label>
                  <input
                    type="text"
                    placeholder="e.g. VNB3M09182"
                    value={newStockSerial}
                    onChange={(e) => setNewStockSerial(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Office Location</label>
                  <select
                    value={newStockLocation}
                    onChange={(e) => setNewStockLocation(e.target.value as AssetLocationType)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                    <label className="block text-neutral-700 font-semibold mb-1">Branch</label>
                    <select
                      value={newStockBranchId}
                      onChange={(e) => setNewStockBranchId(e.target.value)}
                      className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Original Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newStockCost}
                    onChange={(e) => setNewStockCost(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-semibold mb-1">Vendor Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Redington India"
                    value={newStockVendor}
                    onChange={(e) => setNewStockVendor(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsAddStockOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAdding}
                  className="px-4 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-neutral-900 font-sans flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#087443]" />
              Issue Asset to Staff Custodian
            </h3>
            <p className="text-xs text-neutral-500 font-mono">
              Asset: {allocatingAsset.assetCode} ({allocatingAsset.name})
            </p>

            <form onSubmit={handleAllocateSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-700 font-semibold mb-1">
                  Select Staff Member <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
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
                <label className="block text-neutral-700 font-semibold mb-1">
                  Condition on Issue
                </label>
                <input
                  type="text"
                  value={allocationCondition}
                  onChange={(e) => setAllocationCondition(e.target.value)}
                  className="w-full px-3 py-2 rounded-md bg-white border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-neutral-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setAllocatingAsset(null)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAllocating || !selectedStaffId}
                  className="px-4 py-1.5 rounded-lg bg-[#087443] hover:bg-[#075B36] text-white font-semibold text-xs shadow-xs transition-colors disabled:opacity-50"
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
