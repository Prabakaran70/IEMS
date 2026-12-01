"use client";

import React, { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RoleLevel } from "@prisma/client";
import {
  Briefcase,
  Layers,
  Plus,
  Search,
  Users,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  createDesignationAction,
  updateDesignationAction,
  deleteDesignationAction,
  createProductAction,
  updateProductAction,
  deleteProductAction,
} from "@/actions/masters";

interface DesignationItem {
  id: string;
  title: string;
  roleLevel: RoleLevel;
  _count: {
    users: number;
  };
}

interface ProductItem {
  id: string;
  name: string;
  description: string | null;
  _count: {
    users: number;
  };
}

interface MastersClientProps {
  initialDesignations: DesignationItem[];
  initialProducts: ProductItem[];
  isSuperAdmin: boolean;
  canManageMasters?: boolean;
}

const roleBadgeColors: Record<RoleLevel, string> = {
  [RoleLevel.SUPER_ADMIN]: "bg-[#004D29] text-white border-[#004D29]",
  [RoleLevel.CLUSTER_MANAGER]: "bg-[#006837] text-white border-[#006837]",
  [RoleLevel.BRANCH_MANAGER]: "bg-[#FFF1B8] text-[#7A5C00] border-[#FFD200]",
  [RoleLevel.BRANCH_STAFF]: "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]",
};

export function MastersClient({
  initialDesignations,
  initialProducts,
  isSuperAdmin,
  canManageMasters = false,
}: MastersClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") === "products" ? "products" : "designations";
  const [searchQuery, setSearchQuery] = useState("");
  const [isPending, startTransition] = useTransition();

  // Modals state
  const [isDesignationModalOpen, setIsDesignationModalOpen] = useState(false);
  const [editingDesignation, setEditingDesignation] = useState<DesignationItem | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "designation" | "product";
    id: string;
    title: string;
  } | null>(null);

  // Form states
  const [designationForm, setDesignationForm] = useState<{
    title: string;
    roleLevel: RoleLevel;
  }>({
    title: "",
    roleLevel: RoleLevel.BRANCH_STAFF,
  });
  const [designationErrors, setDesignationErrors] = useState<Record<string, string>>({});

  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
  });
  const [productErrors, setProductErrors] = useState<Record<string, string>>({});

  // Tab switcher
  const handleTabChange = (tab: "designations" | "products") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.push(`/admin/masters?${params.toString()}`);
  };

  // Filtered lists
  const filteredDesignations = initialDesignations.filter((des) =>
    des.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredProducts = initialProducts.filter((prod) =>
    prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (prod.description && prod.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Open add designation modal
  const openAddDesignation = () => {
    setEditingDesignation(null);
    setDesignationForm({ title: "", roleLevel: RoleLevel.BRANCH_STAFF });
    setDesignationErrors({});
    setIsDesignationModalOpen(true);
  };

  // Open edit designation modal
  const openEditDesignation = (des: DesignationItem) => {
    setEditingDesignation(des);
    setDesignationForm({ title: des.title, roleLevel: des.roleLevel });
    setDesignationErrors({});
    setIsDesignationModalOpen(true);
  };

  // Submit designation
  const handleDesignationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDesignationErrors({});

    startTransition(async () => {
      let res;
      if (editingDesignation) {
        res = await updateDesignationAction(editingDesignation.id, designationForm);
      } else {
        res = await createDesignationAction(designationForm);
      }

      if (res.success) {
        setIsDesignationModalOpen(false);
        toast.success(
          editingDesignation
            ? "Designation updated successfully"
            : "Designation created successfully"
        );
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setDesignationErrors(res.fieldErrors);
        }
        if (res.error) {
          toast.error(res.error);
        }
      }
    });
  };

  // Open add product modal
  const openAddProduct = () => {
    setEditingProduct(null);
    setProductForm({ name: "", description: "" });
    setProductErrors({});
    setIsProductModalOpen(true);
  };

  // Open edit product modal
  const openEditProduct = (prod: ProductItem) => {
    setEditingProduct(prod);
    setProductForm({ name: prod.name, description: prod.description || "" });
    setProductErrors({});
    setIsProductModalOpen(true);
  };

  // Submit product
  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProductErrors({});

    startTransition(async () => {
      let res;
      if (editingProduct) {
        res = await updateProductAction(editingProduct.id, productForm);
      } else {
        res = await createProductAction(productForm);
      }

      if (res.success) {
        setIsProductModalOpen(false);
        toast.success(
          editingProduct
            ? "Product updated successfully"
            : "Product created successfully"
        );
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setProductErrors(res.fieldErrors);
        }
        if (res.error) {
          toast.error(res.error);
        }
      }
    });
  };

  const openDeleteDesignation = (des: DesignationItem) => {
    if (des._count.users > 0) {
      toast.error(
        `Cannot delete "${des.title}"`,
        `${des._count.users} employee(s) are assigned to it. Reassign employees first.`
      );
      return;
    }

    setDeleteTarget({
      type: "designation",
      id: des.id,
      title: des.title,
    });
  };

  const openDeleteProduct = (prod: ProductItem) => {
    if (prod._count.users > 0) {
      toast.error(
        `Cannot delete "${prod.name}"`,
        `${prod._count.users} employee(s) are assigned to it. Reassign employees first.`
      );
      return;
    }

    setDeleteTarget({
      type: "product",
      id: prod.id,
      title: prod.name,
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;

    startTransition(async () => {
      if (deleteTarget.type === "designation") {
        const res = await deleteDesignationAction(deleteTarget.id);
        if (res.success) {
          toast.success(`Designation "${deleteTarget.title}" deleted successfully`);
          setDeleteTarget(null);
          router.refresh();
        } else {
          toast.error(res.error || "Failed to delete designation");
        }
      } else {
        const res = await deleteProductAction(deleteTarget.id);
        if (res.success) {
          toast.success(`Product "${deleteTarget.title}" deleted successfully`);
          setDeleteTarget(null);
          router.refresh();
        } else {
          toast.error(res.error || "Failed to delete product");
        }
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Organization Masters
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            System designations, role hierarchy categories, and business product lines
          </p>
        </div>

        {canManageMasters && (
          <div className="flex items-center gap-2">
            {currentTab === "designations" ? (
              <button
                type="button"
                onClick={openAddDesignation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Designation
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddProduct}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            )}
          </div>
        )}
      </div>



      {/* Control Bar: Tabs & Search Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2 rounded-md border border-neutral-200">
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-md border border-neutral-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => handleTabChange("designations")}
            className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              currentTab === "designations"
                ? "bg-white text-neutral-900 shadow-xs font-semibold"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Designations</span>
            <span className="ml-1 text-[11px] font-mono px-1.5 py-0.2 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
              {initialDesignations.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("products")}
            className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              currentTab === "products"
                ? "bg-white text-neutral-900 shadow-xs font-semibold"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
              <Layers className="w-3.5 h-3.5" />
              <span>Products</span>
              <span className="ml-1 text-[11px] font-mono px-1.5 py-0.2 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200">
                {initialProducts.length}
              </span>
            </button>
          </div>

          {/* Filter Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                currentTab === "designations"
                  ? "Filter designations..."
                  : "Filter products..."
              }
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>
        </div>

        {/* TAB 1: DESIGNATIONS TABLE */}
        {currentTab === "designations" && (
          <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                      <th className="px-4 py-2 font-medium">Designation Title</th>
                      <th className="px-4 py-2 font-medium">Role Level / System Tier</th>
                      <th className="px-4 py-2 font-medium text-right">Employee Count</th>
                      {canManageMasters && (
                        <th className="px-4 py-2 font-medium text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 text-xs">
                    {filteredDesignations.length === 0 ? (
                      <tr>
                        <td
                          colSpan={canManageMasters ? 4 : 3}
                          className="px-4 py-8 text-center text-xs text-neutral-500 font-mono"
                        >
                          No designations found matching criteria
                        </td>
                      </tr>
                    ) : (
                      filteredDesignations.map((des) => (
                        <tr
                          key={des.id}
                          className="hover:bg-neutral-50/80 transition-colors h-9"
                        >
                          <td className="px-4 py-1.5 font-medium text-neutral-900">
                            {des.title}
                          </td>
                          <td className="px-4 py-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-medium ${des.roleLevel === RoleLevel.SUPER_ADMIN
                                  ? "bg-neutral-900 text-white"
                                  : des.roleLevel === RoleLevel.CLUSTER_MANAGER
                                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                                    : des.roleLevel === RoleLevel.BRANCH_MANAGER
                                      ? "bg-blue-100 text-blue-800 border border-blue-200"
                                      : "bg-neutral-100 text-neutral-700 border border-neutral-200"
                                }`}
                            >
                              {des.roleLevel === RoleLevel.SUPER_ADMIN
                                ? "Super Admin"
                                : des.roleLevel === RoleLevel.CLUSTER_MANAGER
                                  ? "Cluster Lead"
                                  : des.roleLevel === RoleLevel.BRANCH_MANAGER
                                    ? "Branch Manager"
                                    : "Staff / Contributor"}
                            </span>
                          </td>
                          <td className="px-4 py-1.5 text-right font-mono text-neutral-600">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-neutral-400" />
                              {des._count.users}
                            </span>
                          </td>
                          {canManageMasters && (
                            <td className="px-4 py-1.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditDesignation(des)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 px-2 py-1 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                                >
                                  <Edit2 className="w-3 h-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={isPending || des._count.users > 0}
                                  onClick={() => openDeleteDesignation(des)}
                                  title={
                                    des._count.users > 0
                                      ? `Cannot delete: ${des._count.users} employee(s) assigned`
                                      : "Delete designation"
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50 border border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Delete
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
            </div>
              <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-neutral-500">
                <span>Showing {filteredDesignations.length} of {initialDesignations.length} designations</span>
                <span>Role levels govern approval hierarchies</span>
              </div>
            </div>
      )}

            {/* TAB 2: PRODUCTS TABLE */}
            {currentTab === "products" && (
              <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                          <th className="px-4 py-2 font-medium">Product Name</th>
                          <th className="px-4 py-2 font-medium">Description</th>
                          <th className="px-4 py-2 font-medium text-right">Total Active Staff</th>
                          {canManageMasters && (
                            <th className="px-4 py-2 font-medium text-right">Actions</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200 text-xs">
                        {filteredProducts.length === 0 ? (
                          <tr>
                            <td
                              colSpan={canManageMasters ? 4 : 3}
                              className="px-4 py-8 text-center text-xs text-neutral-500 font-mono"
                            >
                              No financial products found
                            </td>
                          </tr>
                        ) : (
                          filteredProducts.map((prod) => (
                            <tr
                              key={prod.id}
                              className="hover:bg-neutral-50/80 transition-colors h-9"
                            >
                              <td className="px-4 py-1.5 font-semibold text-neutral-900">
                                {prod.name}
                              </td>
                              <td className="px-4 py-1.5 text-neutral-600 truncate max-w-xs">
                                {prod.description || <span className="text-neutral-400 italic">No description</span>}
                              </td>
                              <td className="px-4 py-1.5 text-right font-mono text-neutral-600">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3 h-3 text-neutral-400" />
                                  {prod._count.users}
                                </span>
                              </td>
                              {canManageMasters && (
                                <td className="px-4 py-1.5 text-right">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditProduct(prod)}
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 px-2 py-1 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isPending || prod._count.users > 0}
                                      onClick={() => openDeleteProduct(prod)}
                                      title={
                                        prod._count.users > 0
                                          ? `Cannot delete: ${prod._count.users} employee(s) assigned`
                                          : "Delete product"
                                      }
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50 border border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                </div>
                  <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] font-mono text-neutral-500">
                    <span>Showing {filteredProducts.length} of {initialProducts.length} lines of business</span>
                    <span>Allocates staff to financial verticals</span>
                  </div>
                </div>
      )}

                {/* MODAL: ADD / EDIT DESIGNATION */}
                <Modal
                  isOpen={isDesignationModalOpen}
                  onClose={() => setIsDesignationModalOpen(false)}
                  title={editingDesignation ? "Edit Designation" : "Add Designation"}
                  description="Configure organizational job title (system access is governed by App Roles)"
                >
                  <form onSubmit={handleDesignationSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Designation Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={designationForm.title}
                        onChange={(e) =>
                          setDesignationForm({ ...designationForm, title: e.target.value })
                        }
                        placeholder="e.g. Cashier, Field Recovery Agent, Loan Auditor, IT Executive"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                        required
                      />
                      {designationErrors.title && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {designationErrors.title}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Role Level (Operational Authority Tier) <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={designationForm.roleLevel}
                        onChange={(e) =>
                          setDesignationForm({
                            ...designationForm,
                            roleLevel: e.target.value as RoleLevel,
                          })
                        }
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                        required
                      >
                        <option value={RoleLevel.BRANCH_STAFF}>
                          Staff / Contributor (Corporate Dept staff, Cashier, Loan Officer, Assistant HR, etc.)
                        </option>
                        <option value={RoleLevel.BRANCH_MANAGER}>
                          Branch Manager (Branch Head — Oversees local branch staff, leaves & attendance)
                        </option>
                        <option value={RoleLevel.CLUSTER_MANAGER}>
                          Cluster Manager (Regional Lead — Oversees a group of branches)
                        </option>
                        <option value={RoleLevel.SUPER_ADMIN}>
                          Super Admin / Executive (Corporate Administration & Global Master Data)
                        </option>
                      </select>
                      <p className="text-[11px] text-neutral-500 font-mono mt-1">
                        Determines managerial scope (e.g. Branch Manager unlocks the "My Team" & "Approvals" modules).
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setIsDesignationModalOpen(false)}
                        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
                      >
                        {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {editingDesignation ? "Save Changes" : "Create Designation"}
                      </button>
                    </div>
                  </form>
                </Modal>

                {/* MODAL: ADD / EDIT PRODUCT */}
                <Modal
                  isOpen={isProductModalOpen}
                  onClose={() => setIsProductModalOpen(false)}
                  title={editingProduct ? "Edit Product" : "Add Product"}
                  description="Configure lines of business for staff product tagging"
                >
                  <form onSubmit={handleProductSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Product Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={productForm.name}
                        onChange={(e) =>
                          setProductForm({ ...productForm, name: e.target.value })
                        }
                        placeholder="e.g. Gold Loan, Microfinance, MSME Loan"
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                        required
                      />
                      {productErrors.name && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {productErrors.name}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={productForm.description}
                        onChange={(e) =>
                          setProductForm({ ...productForm, description: e.target.value })
                        }
                        placeholder="Operational line of business scope and description..."
                        className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                      />
                      {productErrors.description && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {productErrors.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                      <button
                        type="button"
                        onClick={() => setIsProductModalOpen(false)}
                        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
                      >
                        {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {editingProduct ? "Save Changes" : "Create Product"}
                      </button>
                    </div>
                  </form>
                </Modal>

                {/* CONFIRM DELETE MODAL */}
                <Modal
                  isOpen={!!deleteTarget}
                  onClose={() => !isPending && setDeleteTarget(null)}
                  title={`Delete ${deleteTarget?.type === "designation" ? "Designation" : "Product"}`}
                  maxWidth="max-w-md"
                >
                  <div className="p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-full bg-rose-50 border border-rose-100 text-rose-600 shrink-0">
                        <AlertCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-neutral-900">
                          Are you sure you want to delete{" "}
                          <span className="font-bold underline text-rose-700">
                            {deleteTarget?.title}
                          </span>
                          ?
                        </p>
                        <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                          This action cannot be undone. This master record will be permanently removed from the system.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setDeleteTarget(null)}
                        className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={handleConfirmDelete}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {isPending ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Deleting...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Permanently</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </Modal>
              </div>
            );
}
