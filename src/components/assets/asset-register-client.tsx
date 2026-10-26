"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Laptop,
  Search,
  Plus,
  Filter,
  Download,
  Eye,
  Edit,
  Trash2,
  Calendar,
  Building,
  User,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Wrench,
  X,
  FileText,
  Boxes,
} from "lucide-react";
import { AssetCategory, AssetStatus } from "@prisma/client";
import { AssetNavTabs } from "./asset-nav-tabs";
import {
  createAssetAction,
  updateAssetAction,
  retireAssetAction,
  getAssetDetailsAction,
} from "@/actions/stock-management";
import { canManageITAssets } from "@/lib/rbac";

interface AssetRecord {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  barcode: string | null;
  purchaseCost: number | null;
  purchaseDate: Date | string | null;
  warrantyStart: Date | string | null;
  warrantyExpiry: Date | string | null;
  vendor: string | null;
  invoiceNumber: string | null;
  locationName: string | null;
  condition: string | null;
  status: AssetStatus;
  notes: string | null;
  department: { id: string; name: string } | null;
  branch: { id: string; name: string; code: string } | null;
  assignedTo: { id: string; name: string; employeeId: string } | null;
}

interface Props {
  initialAssets: AssetRecord[];
  departments: { id: string; name: string }[];
  branches: { id: string; name: string; code: string }[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
    appRole?: any | null;
  };
  hideNavTabs?: boolean;
  initialAction?: string;
}

export function AssetRegisterClient({
  initialAssets,
  departments,
  branches,
  user,
  hideNavTabs = false,
  initialAction,
}: Props) {
  const router = useRouter();
  const [assets, setAssets] = useState<AssetRecord[]>(initialAssets);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");

  // Add Asset Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(initialAction === "add");
  const [addForm, setAddForm] = useState<{
    name: string;
    category: AssetCategory;
    brand: string;
    model: string;
    serialNumber: string;
    barcode: string;
    purchaseCost: string;
    purchaseDate: string;
    warrantyStart: string;
    warrantyExpiry: string;
    vendor: string;
    invoiceNumber: string;
    departmentId: string;
    branchId: string;
    locationName: string;
    condition: string;
    notes: string;
  }>({
    name: "",
    category: AssetCategory.LAPTOP,
    brand: "",
    model: "",
    serialNumber: "",
    barcode: "",
    purchaseCost: "",
    purchaseDate: "",
    warrantyStart: "",
    warrantyExpiry: "",
    vendor: "",
    invoiceNumber: "",
    departmentId: departments[0]?.id || "",
    branchId: branches[0]?.id || "",
    locationName: "",
    condition: "EXCELLENT",
    notes: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit Asset Modal
  const [editingAsset, setEditingAsset] = useState<AssetRecord | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    category: AssetCategory;
    brand: string;
    model: string;
    serialNumber: string;
    barcode: string;
    purchaseCost: string;
    vendor: string;
    invoiceNumber: string;
    departmentId: string;
    branchId: string;
    locationName: string;
    condition: string;
    status: AssetStatus;
    notes: string;
  }>({
    name: "",
    category: AssetCategory.LAPTOP,
    brand: "",
    model: "",
    serialNumber: "",
    barcode: "",
    purchaseCost: "",
    vendor: "",
    invoiceNumber: "",
    departmentId: "",
    branchId: "",
    locationName: "",
    condition: "EXCELLENT",
    status: AssetStatus.AVAILABLE,
    notes: "",
  });

  // Details Drawer / Modal
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [assetDetails, setAssetDetails] = useState<any | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Retire Modal
  const [retiringAsset, setRetiringAsset] = useState<AssetRecord | null>(null);
  const [retirementReason, setRetirementReason] = useState("");
  const [isRetiring, setIsRetiring] = useState(false);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return assets.filter((asset) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        asset.name.toLowerCase().includes(q) ||
        asset.assetCode.toLowerCase().includes(q) ||
        (asset.serialNumber && asset.serialNumber.toLowerCase().includes(q)) ||
        (asset.brand && asset.brand.toLowerCase().includes(q)) ||
        (asset.model && asset.model.toLowerCase().includes(q)) ||
        (asset.assignedTo && asset.assignedTo.name.toLowerCase().includes(q));

      const matchesCat = categoryFilter === "ALL" || asset.category === categoryFilter;
      const matchesStatus = statusFilter === "ALL" || asset.status === statusFilter;
      const matchesDept = departmentFilter === "ALL" || asset.department?.id === departmentFilter;

      return matchesSearch && matchesCat && matchesStatus && matchesDept;
    });
  }, [assets, searchQuery, categoryFilter, statusFilter, departmentFilter]);

  // Handle Add Asset Submission
  const handleAddAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    const res = await createAssetAction({
      name: addForm.name,
      category: addForm.category,
      brand: addForm.brand || undefined,
      model: addForm.model || undefined,
      serialNumber: addForm.serialNumber || undefined,
      barcode: addForm.barcode || undefined,
      purchaseCost: addForm.purchaseCost ? parseFloat(addForm.purchaseCost) : undefined,
      purchaseDate: addForm.purchaseDate || undefined,
      warrantyStart: addForm.warrantyStart || undefined,
      warrantyExpiry: addForm.warrantyExpiry || undefined,
      vendor: addForm.vendor || undefined,
      invoiceNumber: addForm.invoiceNumber || undefined,
      departmentId: addForm.departmentId || undefined,
      branchId: addForm.branchId || undefined,
      locationName: addForm.locationName || undefined,
      condition: addForm.condition,
      notes: addForm.notes || undefined,
    });

    setIsSubmitting(false);

    if (res.success && res.data) {
      setIsAddModalOpen(false);
      setAddForm({
        name: "",
        category: AssetCategory.LAPTOP,
        brand: "",
        model: "",
        serialNumber: "",
        barcode: "",
        purchaseCost: "",
        purchaseDate: "",
        warrantyStart: "",
        warrantyExpiry: "",
        vendor: "",
        invoiceNumber: "",
        departmentId: departments[0]?.id || "",
        branchId: branches[0]?.id || "",
        locationName: "",
        condition: "EXCELLENT",
        notes: "",
      });
      router.refresh();
    } else {
      setFormError(res.error || "Failed to register asset");
    }
  };

  // Open Edit Modal
  const openEditModal = (asset: AssetRecord) => {
    setEditingAsset(asset);
    setEditForm({
      name: asset.name,
      category: asset.category,
      brand: asset.brand || "",
      model: asset.model || "",
      serialNumber: asset.serialNumber || "",
      barcode: asset.barcode || "",
      purchaseCost: asset.purchaseCost != null ? String(asset.purchaseCost) : "",
      vendor: asset.vendor || "",
      invoiceNumber: asset.invoiceNumber || "",
      departmentId: asset.department?.id || "",
      branchId: asset.branch?.id || "",
      locationName: asset.locationName || "",
      condition: asset.condition || "GOOD",
      status: asset.status,
      notes: asset.notes || "",
    });
  };

  // Handle Edit Submission
  const handleEditAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsset) return;
    setIsSubmitting(true);

    const res = await updateAssetAction(editingAsset.id, {
      name: editForm.name,
      category: editForm.category,
      brand: editForm.brand || undefined,
      model: editForm.model || undefined,
      serialNumber: editForm.serialNumber || undefined,
      barcode: editForm.barcode || undefined,
      purchaseCost: editForm.purchaseCost ? parseFloat(editForm.purchaseCost) : undefined,
      vendor: editForm.vendor || undefined,
      invoiceNumber: editForm.invoiceNumber || undefined,
      departmentId: editForm.departmentId || undefined,
      branchId: editForm.branchId || undefined,
      locationName: editForm.locationName || undefined,
      condition: editForm.condition,
      status: editForm.status,
      notes: editForm.notes || undefined,
    });

    setIsSubmitting(false);

    if (res.success) {
      setEditingAsset(null);
      router.refresh();
    } else {
      alert(res.error || "Failed to update asset");
    }
  };

  // Handle Retire Asset
  const handleRetireAsset = async () => {
    if (!retiringAsset) return;
    setIsRetiring(true);

    const res = await retireAssetAction(retiringAsset.id, retirementReason);
    setIsRetiring(false);

    if (res.success) {
      setRetiringAsset(null);
      setRetirementReason("");
      router.refresh();
    } else {
      alert(res.error || "Failed to retire asset");
    }
  };

  // View Asset Details Drawer
  const openDetailsDrawer = async (id: string) => {
    setSelectedAssetId(id);
    setIsLoadingDetails(true);
    const res = await getAssetDetailsAction(id);
    setIsLoadingDetails(false);
    if (res.success && res.data) {
      setAssetDetails(res.data);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["Asset Code", "Name", "Category", "Brand", "Model", "Serial #", "Status", "Condition", "Cost", "Assigned To", "Department", "Location"];
    const rows = filteredAssets.map((a) => [
      a.assetCode,
      `"${a.name}"`,
      a.category,
      `"${a.brand || ""}"`,
      `"${a.model || ""}"`,
      `"${a.serialNumber || ""}"`,
      a.status,
      a.condition || "",
      a.purchaseCost || "",
      `"${a.assignedTo ? a.assignedTo.name : "Unassigned"}"`,
      `"${a.department?.name || ""}"`,
      `"${a.locationName || a.branch?.name || ""}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `IT_Asset_Register_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: AssetStatus) => {
    switch (status) {
      case AssetStatus.AVAILABLE:
        return "bg-[#EDF7F0] text-[#087443] border-[#A6F4C5]";
      case AssetStatus.ASSIGNED:
        return "bg-[#EFF8FF] text-[#175CD3] border-[#B2DDFF]";
      case AssetStatus.UNDER_MAINTENANCE:
        return "bg-[#FFF4ED] text-[#B54708] border-[#FECDCA]";
      case AssetStatus.DAMAGED:
        return "bg-[#FEF3F2] text-[#D92D20] border-[#FECDCA]";
      case AssetStatus.RETIRED:
        return "bg-[#F7F9F8] text-[#66736A] border-[#E4EAE5]";
      case AssetStatus.RESERVED:
        return "bg-[#F4F3FF] text-[#5925DC] border-[#D9D6FE]";
      case AssetStatus.LOST:
        return "bg-[#FEF3F2] text-[#D92D20] border-[#FECDCA]";
      default:
        return "bg-[#F7F9F8] text-[#66736A] border-[#E4EAE5]";
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F9F8]">
      {!hideNavTabs && <AssetNavTabs />}

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-[#E4EAE5] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
                Hardware Register
              </span>
              <span className="text-xs text-[#66736A]">
                {filteredAssets.length} of {assets.length} items
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-[#17231C] mt-1.5">
              IT Asset Register
            </h1>
            <p className="text-xs text-[#66736A] mt-0.5">
              Individually tracked IT assets with unique codes, serial numbers, warranty terms, and active assignment states.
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

            {canManageITAssets(user as any) && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#087443] text-xs font-semibold text-white hover:bg-[#075B36] transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register New Asset</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-[#E4EAE5] shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A0AFA4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by asset code, name, serial number, brand, or employee..."
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white placeholder-[#A0AFA4]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Categories</option>
              {Object.values(AssetCategory).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Statuses</option>
              {Object.values(AssetStatus).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:outline-none focus:border-[#087443] bg-white font-medium"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Assets Data Table */}
        <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xs overflow-hidden">
          {filteredAssets.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#66736A]">
              <Laptop className="w-10 h-10 text-[#A0AFA4] mx-auto mb-2 opacity-60" />
              <p className="font-bold text-[#17231C] text-sm">No assets match your filter</p>
              <p className="mt-1">Try adjusting the search query or category filters above.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9F8] border-b border-[#E4EAE5] text-[#66736A] font-bold">
                    <th className="p-3 pl-4">Asset Code & Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Brand & Model</th>
                    <th className="p-3">Serial Number</th>
                    <th className="p-3">Current Assignment</th>
                    <th className="p-3">Department & Location</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-center">Condition</th>
                    <th className="p-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EAE5]">
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-[#F7F9F8]/60 transition-colors">
                      <td className="p-3 pl-4">
                        <div className="font-bold text-[#17231C]">
                          {asset.name}
                        </div>
                        <div className="font-mono text-[10px] text-[#087443] mt-0.5">
                          {asset.assetCode}
                        </div>
                      </td>

                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F7F9F8] text-[#66736A] border border-[#E4EAE5]">
                          {asset.category}
                        </span>
                      </td>

                      <td className="p-3 text-[#17231C]">
                        <span className="font-semibold">{asset.brand || "-"}</span>
                        {asset.model && (
                          <span className="text-[#66736A] block text-[11px] truncate max-w-[160px]">
                            {asset.model}
                          </span>
                        )}
                      </td>

                      <td className="p-3 font-mono text-[11px] text-[#66736A]">
                        {asset.serialNumber || "-"}
                      </td>

                      <td className="p-3">
                        {asset.assignedTo ? (
                          <div>
                            <span className="font-bold text-[#17231C] block">
                              {asset.assignedTo.name}
                            </span>
                            <span className="text-[10px] text-[#66736A] font-mono">
                              {asset.assignedTo.employeeId}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#A0AFA4] italic">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-[#66736A]">
                        <div className="font-medium text-[#17231C]">
                          {asset.department?.name || "-"}
                        </div>
                        <div className="text-[10px] truncate max-w-[140px]">
                          {asset.locationName || asset.branch?.name || "-"}
                        </div>
                      </td>

                      <td className="p-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(
                            asset.status
                          )}`}
                        >
                          {asset.status}
                        </span>
                      </td>

                      <td className="p-3 text-center font-medium text-[#66736A]">
                        {asset.condition || "-"}
                      </td>

                      <td className="p-3 pr-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openDetailsDrawer(asset.id)}
                            className="p-1.5 rounded-md text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] transition-colors"
                            title="View Asset Details & History"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => openEditModal(asset)}
                            className="p-1.5 rounded-md text-[#66736A] hover:text-[#087443] hover:bg-[#EDF7F0] transition-colors"
                            title="Edit Asset Details"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          {asset.status !== AssetStatus.RETIRED && (
                            <button
                              onClick={() => setRetiringAsset(asset)}
                              className="p-1.5 rounded-md text-[#66736A] hover:text-[#D92D20] hover:bg-[#FEF3F2] transition-colors"
                              title="Retire Asset"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add Asset Modal */}
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">Register New IT Asset</h3>
                  <p className="text-xs text-[#66736A]">Enter individual device hardware details and specifications.</p>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddAsset} className="p-6 overflow-y-auto space-y-4 text-xs">
                {formError && (
                  <div className="p-3 rounded-lg bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA] font-medium">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Asset Name *</label>
                    <input
                      type="text"
                      required
                      value={addForm.name}
                      onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                      placeholder="e.g. ThinkPad T14 Gen 4"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Category *</label>
                    <select
                      value={addForm.category}
                      onChange={(e) => setAddForm({ ...addForm, category: e.target.value as AssetCategory })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none bg-white font-medium"
                    >
                      {Object.values(AssetCategory).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Brand</label>
                    <input
                      type="text"
                      value={addForm.brand}
                      onChange={(e) => setAddForm({ ...addForm, brand: e.target.value })}
                      placeholder="e.g. Lenovo, Dell, Apple"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Model / Specs</label>
                    <input
                      type="text"
                      value={addForm.model}
                      onChange={(e) => setAddForm({ ...addForm, model: e.target.value })}
                      placeholder="e.g. Core i7, 32GB RAM, 1TB SSD"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Serial Number</label>
                    <input
                      type="text"
                      value={addForm.serialNumber}
                      onChange={(e) => setAddForm({ ...addForm, serialNumber: e.target.value })}
                      placeholder="e.g. PF4A9821 (Unique)"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Barcode / QR</label>
                    <input
                      type="text"
                      value={addForm.barcode}
                      onChange={(e) => setAddForm({ ...addForm, barcode: e.target.value })}
                      placeholder="e.g. BC-LAP-001"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Purchase Cost (₹)</label>
                    <input
                      type="number"
                      value={addForm.purchaseCost}
                      onChange={(e) => setAddForm({ ...addForm, purchaseCost: e.target.value })}
                      placeholder="e.g. 85000"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Purchase Date</label>
                    <input
                      type="date"
                      value={addForm.purchaseDate}
                      onChange={(e) => setAddForm({ ...addForm, purchaseDate: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Warranty Expiry Date</label>
                    <input
                      type="date"
                      value={addForm.warrantyExpiry}
                      onChange={(e) => setAddForm({ ...addForm, warrantyExpiry: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Vendor Name</label>
                    <input
                      type="text"
                      value={addForm.vendor}
                      onChange={(e) => setAddForm({ ...addForm, vendor: e.target.value })}
                      placeholder="e.g. Lenovo Commercial India"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Department</label>
                    <select
                      value={addForm.departmentId}
                      onChange={(e) => setAddForm({ ...addForm, departmentId: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none bg-white font-medium"
                    >
                      <option value="">None / Floating</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Location / Office</label>
                    <input
                      type="text"
                      value={addForm.locationName}
                      onChange={(e) => setAddForm({ ...addForm, locationName: e.target.value })}
                      placeholder="e.g. Head Office - Floor 3"
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Notes & Specifications</label>
                  <textarea
                    rows={2}
                    value={addForm.notes}
                    onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                    placeholder="Enter any additional serial details, accessories provided, etc."
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#E4EAE5] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-[#E4EAE5] text-[#66736A] font-semibold hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-lg bg-[#087443] text-white font-bold hover:bg-[#075B36] transition-colors"
                  >
                    {isSubmitting ? "Registering..." : "Register Asset"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Asset Modal */}
        {editingAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">Edit Asset Details</h3>
                  <p className="text-xs text-[#66736A] font-mono">{editingAsset.assetCode}</p>
                </div>
                <button onClick={() => setEditingAsset(null)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEditAsset} className="p-6 overflow-y-auto space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Asset Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Status</label>
                    <select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value as AssetStatus })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none bg-white font-medium"
                    >
                      {Object.values(AssetStatus).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-[#17231C] block mb-1">Condition</label>
                    <select
                      value={editForm.condition}
                      onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none bg-white font-medium"
                    >
                      <option value="EXCELLENT">EXCELLENT</option>
                      <option value="GOOD">GOOD</option>
                      <option value="FAIR">FAIR</option>
                      <option value="NEEDS REPAIR">NEEDS REPAIR</option>
                      <option value="DAMAGED">DAMAGED</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Location / Office</label>
                  <input
                    type="text"
                    value={editForm.locationName}
                    onChange={(e) => setEditForm({ ...editForm, locationName: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#17231C] block mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={editForm.notes}
                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-[#17231C] focus:border-[#087443] outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#E4EAE5] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingAsset(null)}
                    className="px-4 py-2 rounded-lg border border-[#E4EAE5] text-[#66736A] font-semibold hover:bg-[#F7F9F8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-lg bg-[#087443] text-white font-bold hover:bg-[#075B36] transition-colors"
                  >
                    {isSubmitting ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Retire Asset Confirmation Modal */}
        {retiringAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-full bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA]">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#17231C]">Retire Asset Lifecycle</h3>
                  <p className="text-xs text-[#66736A]">Decommission {retiringAsset.assetCode}</p>
                </div>
              </div>

              <p className="text-xs text-[#66736A] leading-relaxed">
                Retiring an asset permanently marks it as obsolete or end-of-life. It will be removed from available allocation pools while preserving complete historical records.
              </p>

              <div>
                <label className="font-bold text-[#17231C] block mb-1 text-xs">Retirement Reason *</label>
                <textarea
                  rows={2}
                  required
                  value={retirementReason}
                  onChange={(e) => setRetirementReason(e.target.value)}
                  placeholder="e.g. End of 5-year lease, unrepairable hardware failure, or scrapped"
                  className="w-full p-2.5 rounded-lg border border-[#E4EAE5] text-xs text-[#17231C] focus:border-[#087443] outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRetiringAsset(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#E4EAE5] text-xs font-semibold text-[#66736A] hover:bg-[#F7F9F8]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRetireAsset}
                  disabled={isRetiring || !retirementReason}
                  className="px-4 py-1.5 rounded-lg bg-[#D92D20] text-xs font-bold text-white hover:bg-[#B42318] transition-colors disabled:opacity-50"
                >
                  {isRetiring ? "Retiring..." : "Confirm Retirement"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Details Drawer / Modal */}
        {selectedAssetId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs">
            <div className="bg-white rounded-xl border border-[#E4EAE5] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E4EAE5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#17231C]">Asset Details & History</h3>
                  <p className="text-xs text-[#66736A] font-mono">
                    {assetDetails?.asset?.assetCode || "Loading..."}
                  </p>
                </div>
                <button onClick={() => setSelectedAssetId(null)} className="p-1 rounded-md text-[#66736A] hover:bg-[#F7F9F8]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6 text-xs">
                {isLoadingDetails ? (
                  <p className="text-center py-8 text-[#66736A]">Loading comprehensive asset record...</p>
                ) : assetDetails ? (
                  <>
                    {/* Header Spec Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 bg-[#F7F9F8] p-4 rounded-xl border border-[#E4EAE5]">
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Asset Name</span>
                        <span className="font-bold text-[#17231C]">{assetDetails.asset.name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Category</span>
                        <span className="font-semibold text-[#17231C]">{assetDetails.asset.category}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Status</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block ${getStatusBadge(assetDetails.asset.status)}`}>
                          {assetDetails.asset.status}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Serial Number</span>
                        <span className="font-mono text-[#17231C]">{assetDetails.asset.serialNumber || "-"}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Purchase Cost</span>
                        <span className="font-bold text-[#087443]">
                          {assetDetails.asset.purchaseCost != null ? `₹${assetDetails.asset.purchaseCost.toLocaleString()}` : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[#66736A] uppercase block">Warranty Expiry</span>
                        <span className="font-medium text-[#17231C]">
                          {assetDetails.asset.warrantyExpiry ? new Date(assetDetails.asset.warrantyExpiry).toLocaleDateString() : "-"}
                        </span>
                      </div>
                    </div>

                    {/* Assignment History */}
                    <div>
                      <h4 className="text-xs font-bold text-[#17231C] mb-2 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#087443]" />
                        <span>Employee Allocation History ({assetDetails.allocations?.length || 0})</span>
                      </h4>
                      {assetDetails.allocations?.length === 0 ? (
                        <p className="text-[#66736A] italic py-2">No past employee assignments recorded.</p>
                      ) : (
                        <div className="border border-[#E4EAE5] rounded-lg divide-y divide-[#E4EAE5] overflow-hidden">
                          {assetDetails.allocations.map((al: any) => (
                            <div key={al.id} className="p-3 bg-white flex items-center justify-between">
                              <div>
                                <span className="font-bold text-[#17231C] block">
                                  {al.user?.name} ({al.user?.employeeId})
                                </span>
                                <span className="text-[10px] text-[#66736A]">
                                  Allocated: {new Date(al.allocatedAt).toLocaleDateString()} by {al.allocatedBy?.name}
                                </span>
                                {al.conditionOnIssue && (
                                  <span className="text-[10px] text-[#66736A] block">
                                    Issue condition: {al.conditionOnIssue}
                                  </span>
                                )}
                              </div>
                              <div className="text-right">
                                {al.returnedAt ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F7F9F8] text-[#66736A] border border-[#E4EAE5]">
                                    Returned on {new Date(al.returnedAt).toLocaleDateString()}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]">
                                    Currently Assigned
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Maintenance Records */}
                    <div>
                      <h4 className="text-xs font-bold text-[#17231C] mb-2 flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-[#B54708]" />
                        <span>Maintenance & Service Tickets ({assetDetails.maintenances?.length || 0})</span>
                      </h4>
                      {assetDetails.maintenances?.length === 0 ? (
                        <p className="text-[#66736A] italic py-2">No maintenance history on record.</p>
                      ) : (
                        <div className="border border-[#E4EAE5] rounded-lg divide-y divide-[#E4EAE5] overflow-hidden">
                          {assetDetails.maintenances.map((m: any) => (
                            <div key={m.id} className="p-3 bg-white flex items-center justify-between">
                              <div>
                                <span className="font-bold text-[#17231C] block">
                                  {m.maintenanceCode}: {m.problemDescription}
                                </span>
                                <span className="text-[10px] text-[#66736A]">
                                  Reported: {new Date(m.reportedDate).toLocaleDateString()} • Technician: {m.technicianName || m.serviceVendor || "-"}
                                </span>
                              </div>
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFF4ED] text-[#B54708] border border-[#FECDCA]">
                                {m.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="p-4 bg-[#F7F9F8] border-t border-[#E4EAE5] text-right">
                <button
                  onClick={() => setSelectedAssetId(null)}
                  className="px-4 py-1.5 rounded-lg border border-[#E4EAE5] bg-white text-xs font-bold text-[#17231C] hover:bg-[#F7F9F8]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
