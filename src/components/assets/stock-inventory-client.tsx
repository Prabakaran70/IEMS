"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Boxes,
  Search,
  Plus,
  Filter,
  Download,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Edit,
  Sliders,
  ArrowRightLeft,
  Package,
  X,
  History,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  createStockItemAction,
  adjustStockItemAction,
  recordDamagedStockAction,
} from "@/actions/stock-management";
import { canManageStockInwarding } from "@/lib/rbac";

interface StockItemRecord {
  id: string;
  name: string;
  sku: string;
  category: string;
  description: string | null;
  uom: string;
  currentStock: number;
  reservedQuantity: number;
  availableQuantity: number;
  minimumStock: number;
  reorderLevel: number;
  maxStock: number | null;
  storageLocation: string | null;
  vendor: string | null;
  purchaseCost: number | null;
  status: string;
  updatedAt: Date | string;
  branch: { name: string; code: string } | null;
}

interface Props {
  initialItems: StockItemRecord[];
  branches: { id: string; name: string; code: string }[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
    appRole?: any | null;
  };
  hideNavTabs?: boolean;
}

export function StockInventoryClient({
  initialItems,
  branches,
  user,
  hideNavTabs = false,
}: Props) {
  const router = useRouter();
  const [items, setItems] = useState<StockItemRecord[]>(initialItems);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockLevelFilter, setStockLevelFilter] = useState("ALL");

  // Create Item Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    sku: "",
    category: "CABLES",
    description: "",
    uom: "PCS",
    initialStock: 0,
    minimumStock: 5,
    reorderLevel: 10,
    maxStock: 50,
    storageLocation: "",
    vendor: "",
    purchaseCost: "",
    branchId: branches[0]?.id || "",
  });
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Stock Adjustment Modal
  const [adjustingItem, setAdjustingItem] = useState<StockItemRecord | null>(null);
  const [adjustmentDelta, setAdjustmentDelta] = useState<number>(0);
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Damaged Stock Write-off Modal
  const [damagingItem, setDamagingItem] = useState<StockItemRecord | null>(null);
  const [damageQty, setDamageQty] = useState<number>(1);
  const [damageReason, setDamageReason] = useState("");
  const [isDamaging, setIsDamaging] = useState(false);
  const [damageError, setDamageError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.category));
    return Array.from(set).sort();
  }, [items]);

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        (item.vendor && item.vendor.toLowerCase().includes(q)) ||
        (item.storageLocation && item.storageLocation.toLowerCase().includes(q));

      const matchesCat = categoryFilter === "ALL" || item.category === categoryFilter;

      let matchesLevel = true;
      if (stockLevelFilter === "LOW") {
        matchesLevel = item.availableQuantity <= item.minimumStock;
      } else if (stockLevelFilter === "REORDER") {
        matchesLevel = item.availableQuantity <= item.reorderLevel;
      } else if (stockLevelFilter === "HEALTHY") {
        matchesLevel = item.availableQuantity > item.reorderLevel;
      }

      return matchesSearch && matchesCat && matchesLevel;
    });
  }, [items, searchQuery, categoryFilter, stockLevelFilter]);

  // Summary Metrics
  const lowCount = items.filter((i) => i.availableQuantity <= i.minimumStock).length;
  const totalUnits = items.reduce((acc, i) => acc + i.currentStock, 0);
  const totalValuation = items.reduce(
    (acc, i) => acc + (i.purchaseCost ? i.purchaseCost * i.currentStock : 0),
    0
  );

  // Handle Create Stock Item
  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setIsCreating(true);

    const res = await createStockItemAction({
      name: createForm.name,
      sku: createForm.sku,
      category: createForm.category,
      description: createForm.description || undefined,
      uom: createForm.uom,
      initialStock: Number(createForm.initialStock) || 0,
      minimumStock: Number(createForm.minimumStock) || 5,
      reorderLevel: Number(createForm.reorderLevel) || 10,
      maxStock: createForm.maxStock ? Number(createForm.maxStock) : undefined,
      storageLocation: createForm.storageLocation || undefined,
      vendor: createForm.vendor || undefined,
      purchaseCost: createForm.purchaseCost ? parseFloat(createForm.purchaseCost) : undefined,
      branchId: createForm.branchId || undefined,
    });

    setIsCreating(false);

    if (res.success) {
      setIsCreateModalOpen(false);
      setCreateForm({
        name: "",
        sku: "",
        category: "CABLES",
        description: "",
        uom: "PCS",
        initialStock: 0,
        minimumStock: 5,
        reorderLevel: 10,
        maxStock: 50,
        storageLocation: "",
        vendor: "",
        purchaseCost: "",
        branchId: branches[0]?.id || "",
      });
      router.refresh();
    } else {
      setCreateError(res.error || "Failed to create stock item");
    }
  };

  // Handle Stock Adjustment
  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;
    setAdjustError(null);
    setIsAdjusting(true);

    const res = await adjustStockItemAction(
      adjustingItem.id,
      Number(adjustmentDelta),
      adjustmentReason
    );

    setIsAdjusting(false);

    if (res.success) {
      setAdjustingItem(null);
      setAdjustmentDelta(0);
      setAdjustmentReason("");
      router.refresh();
    } else {
      setAdjustError(res.error || "Failed to adjust stock");
    }
  };

  // Handle Record Damaged Stock
  const handleRecordDamage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!damagingItem) return;
    setDamageError(null);
    setIsDamaging(true);

    const res = await recordDamagedStockAction(
      damagingItem.id,
      Number(damageQty),
      damageReason
    );

    setIsDamaging(false);

    if (res.success) {
      setDamagingItem(null);
      setDamageQty(1);
      setDamageReason("");
      router.refresh();
    } else {
      setDamageError(res.error || "Failed to record damaged stock");
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["SKU", "Item Name", "Category", "On-Hand", "Reserved", "Available", "Min Stock", "Reorder Level", "Unit Cost", "Storage Location"];
    const rows = filteredItems.map((i) => [
      i.sku,
      `"${i.name}"`,
      i.category,
      i.currentStock,
      i.reservedQuantity,
      i.availableQuantity,
      i.minimumStock,
      i.reorderLevel,
      i.purchaseCost || "",
      `"${i.storageLocation || ""}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Stock_Inventory_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F9F8]">
      {!hideNavTabs && <AssetNavTabs lowStockCount={lowCount} />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E4EAE5] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
                Consumables & Bulk Tracking
              </span>
              <span className="text-xs text-[#66736A]">{items.length} total SKUs</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#17231C] mt-1.5">
              Stock Inventory Management
            </h1>
            <p className="text-xs text-[#66736A] mt-0.5">
              Quantity-based tracking for peripherals, cables, adapters, connectors, and consumables with minimum reorder thresholds.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E4EAE5] bg-white text-xs font-semibold text-[#17231C] hover:bg-[#F7F9F8] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#66736A]" />
              <span>Export CSV</span>
            </button>

            {canManageStockInwarding(user as any) && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#087443] text-xs font-semibold text-white hover:bg-[#075B36] transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Stock Item</span>
              </button>
            )}
          </div>
        </div>

        {/* Inventory Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs">
            <span className="text-xs text-[#66736A] font-semibold">Total Stock SKUs</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-[#17231C]">{items.length}</span>
              <span className="text-xs text-[#66736A]">catalog items</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs">
            <span className="text-xs text-[#66736A] font-semibold">Total Physical Units</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-[#087443]">{totalUnits.toLocaleString()}</span>
              <span className="text-xs text-[#66736A]">on-hand</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs">
            <span className="text-xs text-[#66736A] font-semibold">Low-Stock Items</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className={`text-2xl font-bold ${lowCount > 0 ? "text-[#D92D20]" : "text-[#087443]"}`}>
                {lowCount}
              </span>
              <span className="text-xs text-[#66736A]">below minimum</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs">
            <span className="text-xs text-[#66736A] font-semibold">Total Valuation</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-[#17231C]">
                ₹{totalValuation.toLocaleString()}
              </span>
              <span className="text-xs text-[#66736A]">inventory cost</span>
            </div>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A0AFA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by SKU, item name, vendor, storage location..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white placeholder-[#A0AFA4]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={stockLevelFilter}
              onChange={(e) => setStockLevelFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="LOW">Low Stock Only</option>
              <option value="REORDER">Reorder Level</option>
              <option value="HEALTHY">Healthy Stock</option>
            </select>
          </div>
        </div>

        {/* Stock Items Table */}
        <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xs overflow-hidden">
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#66736A]">
              <Boxes className="w-10 h-10 text-[#A0AFA4] mx-auto mb-2 opacity-60" />
              <p className="font-bold text-[#17231C] text-sm">No stock items found</p>
              <p className="mt-1">Add your first consumable item or change search filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E4EAE5] text-[#66736A] font-bold">
                    <th className="p-3 pl-4">SKU & Item Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Location & Vendor</th>
                    <th className="p-3 text-center">On-Hand Stock</th>
                    <th className="p-3 text-center">Reserved</th>
                    <th className="p-3 text-center">Available</th>
                    <th className="p-3 text-center">Min Threshold</th>
                    <th className="p-3 text-center">Reorder Level</th>
                    <th className="p-3 text-right">Unit Cost</th>
                    <th className="p-3 pr-4 text-right">Inventory Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE5]">
                  {filteredItems.map((item) => {
                    const isLow = item.availableQuantity <= item.minimumStock;
                    const isReorder = item.availableQuantity <= item.reorderLevel;

                    return (
                      <tr key={item.id} className="hover:bg-[#F7F9F8]/60 transition-colors">
                        <td className="p-3 pl-4">
                          <div className="font-bold text-[#17231C] flex items-center gap-1.5">
                            <span>{item.name}</span>
                            {isLow && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA]">
                                LOW
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[10px] text-[#087443] mt-0.5">
                            {item.sku}
                          </div>
                        </td>

                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F7F9F8] text-[#66736A] border border-[#E4EAE5]">
                            {item.category}
                          </span>
                        </td>

                        <td className="p-3 text-[#66736A]">
                          <div className="text-[#17231C] font-medium">
                            {item.storageLocation || "-"}
                          </div>
                          <div className="text-[10px] truncate max-w-[150px]">
                            {item.vendor || "-"}
                          </div>
                        </td>

                        <td className="p-3 text-center font-bold text-[#17231C]">
                          {item.currentStock} {item.uom}
                        </td>

                        <td className="p-3 text-center text-[#66736A]">
                          {item.reservedQuantity} {item.uom}
                        </td>

                        <td className="p-3 text-center">
                          <span
                            className={`font-bold px-2 py-0.5 rounded-full text-[11px] ${
                              isLow
                                ? "bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA]"
                                : isReorder
                                ? "bg-[#FFF4ED] text-[#B54708] border border-[#FECDCA]"
                                : "bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]"
                            }`}
                          >
                            {item.availableQuantity} {item.uom}
                          </span>
                        </td>

                        <td className="p-3 text-center text-[#66736A]">
                          {item.minimumStock} {item.uom}
                        </td>

                        <td className="p-3 text-center text-[#66736A]">
                          {item.reorderLevel} {item.uom}
                        </td>

                        <td className="p-3 text-right font-medium text-[#17231C]">
                          {item.purchaseCost != null ? `₹${item.purchaseCost.toLocaleString()}` : "-"}
                        </td>

                        <td className="p-3 pr-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setAdjustingItem(item);
                                setAdjustmentDelta(0);
                                setAdjustmentReason("");
                                setAdjustError(null);
                              }}
                              className="px-2 py-1 rounded bg-white border border-[#E4EAE5] text-[#17231C] text-[11px] font-semibold hover:bg-[#F7F9F8] hover:border-[#087443] transition-colors"
                              title="Stock Adjustment (+/-)"
                            >
                              Adjust
                            </button>

                            <button
                              onClick={() => {
                                setDamagingItem(item);
                                setDamageQty(1);
                                setDamageReason("");
                                setDamageError(null);
                              }}
                              className="px-2 py-1 rounded bg-[#FEF3F2] border border-[#FECDCA] text-[#D92D20] text-[11px] font-bold hover:bg-[#FECDCA]/40 transition-colors"
                              title="Write-off Damaged Units"
                            >
                              Damage
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create Stock Item Modal */}
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">Create New Stock Item</h3>
                  <p className="text-xs text-[#66736A]">Register consumable or bulk hardware item for inventory tracking.</p>
                </div>
                <button onClick={() => setIsCreateModalOpen(false)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateItem} className="p-6 overflow-y-auto space-y-4 text-xs">
                {createError && (
                  <div className="p-3 rounded-lg bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA] font-medium">
                    {createError}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Item Name *</label>
                    <input
                      type="text"
                      required
                      value={createForm.name}
                      onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                      placeholder="e.g. HDMI Cable 2M"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">SKU / Item Code *</label>
                    <input
                      type="text"
                      required
                      value={createForm.sku}
                      onChange={(e) => setCreateForm({ ...createForm, sku: e.target.value })}
                      placeholder="e.g. CAB-HDMI-002"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Category *</label>
                    <input
                      type="text"
                      required
                      value={createForm.category}
                      onChange={(e) => setCreateForm({ ...createForm, category: e.target.value.toUpperCase() })}
                      placeholder="CABLES, PERIPHERALS, ADAPTERS"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none uppercase font-medium"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Unit of Measurement (UOM)</label>
                    <input
                      type="text"
                      required
                      value={createForm.uom}
                      onChange={(e) => setCreateForm({ ...createForm, uom: e.target.value.toUpperCase() })}
                      placeholder="PCS, SET, BOX, METERS"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none uppercase font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Initial Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={createForm.initialStock}
                      onChange={(e) => setCreateForm({ ...createForm, initialStock: parseInt(e.target.value) || 0 })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Min Threshold *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={createForm.minimumStock}
                      onChange={(e) => setCreateForm({ ...createForm, minimumStock: parseInt(e.target.value) || 5 })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Reorder Level *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={createForm.reorderLevel}
                      onChange={(e) => setCreateForm({ ...createForm, reorderLevel: parseInt(e.target.value) || 10 })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Storage Location</label>
                    <input
                      type="text"
                      value={createForm.storageLocation}
                      onChange={(e) => setCreateForm({ ...createForm, storageLocation: e.target.value })}
                      placeholder="e.g. IT Store Shelf A-3"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Purchase Cost (₹)</label>
                    <input
                      type="number"
                      value={createForm.purchaseCost}
                      onChange={(e) => setCreateForm({ ...createForm, purchaseCost: e.target.value })}
                      placeholder="e.g. 450"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Description / Notes</label>
                  <textarea
                    rows={2}
                    value={createForm.description}
                    onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                    placeholder="Technical specifications or use guidelines..."
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#E4EAE5] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#E4EAE5] text-[#66736A] font-semibold hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="px-5 py-2 rounded-lg bg-[#087443] text-white font-bold hover:bg-[#075B36] transition-colors"
                  >
                    {isCreating ? "Saving..." : "Create Item"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Adjust Stock Balance Modal */}
        {adjustingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#17231C]">Stock Balance Adjustment</h3>
                  <p className="text-xs text-[#66736A] font-mono">{adjustingItem.name} ({adjustingItem.sku})</p>
                </div>
                <button onClick={() => setAdjustingItem(null)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {adjustError && (
                <div className="p-2.5 rounded-lg bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA] text-xs font-medium">
                  {adjustError}
                </div>
              )}

              <div className="bg-[#F7F9F8] p-3 rounded-lg border border-[#E4EAE5] flex items-center justify-between text-xs">
                <span className="text-[#66736A]">Current Physical Stock:</span>
                <span className="font-bold text-[#17231C]">{adjustingItem.currentStock} {adjustingItem.uom}</span>
              </div>

              <form onSubmit={handleAdjustStock} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#17231C] block mb-1">
                    Delta Quantity (+ for addition, - for removal) *
                  </label>
                  <input
                    type="number"
                    required
                    value={adjustmentDelta}
                    onChange={(e) => setAdjustmentDelta(parseInt(e.target.value) || 0)}
                    placeholder="e.g. +5 or -2"
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none font-bold"
                  />
                  <span className="text-[10px] text-[#66736A] mt-1 block">
                    Resulting balance: {adjustingItem.currentStock + adjustmentDelta} {adjustingItem.uom}
                  </span>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">
                    Mandatory Authorized Reason *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={adjustmentReason}
                    onChange={(e) => setAdjustmentReason(e.target.value)}
                    placeholder="e.g. Periodic physical inventory audit count reconciliation"
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E4EAE5] font-semibold text-[#66736A] hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAdjusting || adjustmentDelta === 0 || !adjustmentReason}
                    className="px-4 py-1.5 rounded-lg bg-[#087443] font-bold text-white hover:bg-[#075B36] transition-colors disabled:opacity-50"
                  >
                    {isAdjusting ? "Updating..." : "Confirm Adjustment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Record Damaged Stock Modal */}
        {damagingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA]">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#17231C]">Record Damaged Stock</h3>
                  <p className="text-xs text-[#66736A] font-mono">{damagingItem.name}</p>
                </div>
              </div>

              {damageError && (
                <div className="p-2.5 rounded-lg bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA] text-xs font-medium">
                  {damageError}
                </div>
              )}

              <p className="text-xs text-[#66736A] leading-relaxed">
                Damaged stock units are written off and atomically deducted from usable inventory to prevent invalid issues.
              </p>

              <form onSubmit={handleRecordDamage} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-[#17231C] block mb-1">
                    Damaged Quantity ({damagingItem.uom}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={damagingItem.availableQuantity}
                    required
                    value={damageQty}
                    onChange={(e) => setDamageQty(parseInt(e.target.value) || 1)}
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none font-bold"
                  />
                  <span className="text-[10px] text-[#66736A] mt-1 block">
                    Available to write off: {damagingItem.availableQuantity} {damagingItem.uom}
                  </span>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">
                    Damage Reason / Inspection Notes *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={damageReason}
                    onChange={(e) => setDamageReason(e.target.value)}
                    placeholder="e.g. Pin bend on RJ45 connector, cut wire on HDMI cable"
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDamagingItem(null)}
                    className="px-3 py-1.5 rounded-lg border border-[#E4EAE5] font-semibold text-[#66736A] hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isDamaging || damageQty <= 0 || !damageReason}
                    className="px-4 py-1.5 rounded-lg bg-[#D92D20] font-bold text-white hover:bg-[#B42318] transition-colors disabled:opacity-50"
                  >
                    {isDamaging ? "Writing off..." : "Write-Off Stock"}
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
