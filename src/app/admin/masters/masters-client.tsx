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
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import {
  createDesignationAction,
  updateDesignationAction,
  createProductAction,
  updateProductAction,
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
}

const roleBadgeColors: Record<RoleLevel, string> = {
  [RoleLevel.SUPER_ADMIN]: "bg-neutral-900 text-white border-neutral-800",
  [RoleLevel.CLUSTER_MANAGER]: "bg-neutral-800 text-neutral-100 border-neutral-700",
  [RoleLevel.BRANCH_MANAGER]: "bg-neutral-200 text-neutral-900 border-neutral-300",
  [RoleLevel.BRANCH_STAFF]: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

export function MastersClient({
  initialDesignations,
  initialProducts,
  isSuperAdmin,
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

  const [serverMessage, setServerMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Tab switcher
  const handleTabChange = (tab: "designations" | "products") => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.push(`/admin/masters?${params.toString()}`);
  };

  // Filtered lists
  const filteredDesignations = initialDesignations.filter((des) =>
    des.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    des.roleLevel.toLowerCase().includes(searchQuery.toLowerCase())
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
    setServerMessage(null);

    startTransition(async () => {
      let res;
      if (editingDesignation) {
        res = await updateDesignationAction(editingDesignation.id, designationForm);
      } else {
        res = await createDesignationAction(designationForm);
      }

      if (res.success) {
        setIsDesignationModalOpen(false);
        setServerMessage({
          type: "success",
          text: editingDesignation
            ? "Designation updated successfully"
            : "Designation created successfully",
        });
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setDesignationErrors(res.fieldErrors);
        }
        if (res.error) {
          setServerMessage({ type: "error", text: res.error });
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
    setServerMessage(null);

    startTransition(async () => {
      let res;
      if (editingProduct) {
        res = await updateProductAction(editingProduct.id, productForm);
      } else {
        res = await createProductAction(productForm);
      }

      if (res.success) {
        setIsProductModalOpen(false);
        setServerMessage({
          type: "success",
          text: editingProduct
            ? "Product updated successfully"
            : "Product created successfully",
        });
        router.refresh();
      } else {
        if (res.fieldErrors) {
          setProductErrors(res.fieldErrors);
        }
        if (res.error) {
          setServerMessage({ type: "error", text: res.error });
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

        {isSuperAdmin && (
          <div className="flex items-center gap-2">
            {currentTab === "designations" ? (
              <button
                type="button"
                onClick={openAddDesignation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Designation
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddProduct}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            )}
          </div>
        )}
      </div>

      {/* Server Feedback Notification */}
      {serverMessage && (
        <div
          className={`px-3 py-2 rounded-md text-xs font-mono flex items-center justify-between border ${
            serverMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {serverMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{serverMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setServerMessage(null)}
            className="text-neutral-400 hover:text-neutral-700 text-xs font-bold px-1"
          >
            &times;
          </button>
        </div>
      )}

      {/* Control Bar: Tabs & Search Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2 rounded-md border border-neutral-200">
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-md border border-neutral-200">
          <button
            type="button"
            onClick={() => handleTabChange("designations")}
            className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-medium transition-colors ${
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
            className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-medium transition-colors ${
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
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                  <th className="px-4 py-2 font-medium">Designation Title</th>
                  <th className="px-4 py-2 font-medium">Role Level Category</th>
                  <th className="px-4 py-2 font-medium text-right">Employee Count</th>
                  {isSuperAdmin && (
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {filteredDesignations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isSuperAdmin ? 4 : 3}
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
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                            roleBadgeColors[des.roleLevel]
                          }`}
                        >
                          {des.roleLevel}
                        </span>
                      </td>
                      <td className="px-4 py-1.5 text-right font-mono text-neutral-600">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3 text-neutral-400" />
                          {des._count.users}
                        </span>
                      </td>
                      {isSuperAdmin && (
                        <td className="px-4 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditDesignation(des)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 px-2 py-1 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
            <span>Showing {filteredDesignations.length} of {initialDesignations.length} designations</span>
            <span>Role levels govern approval hierarchies</span>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS TABLE */}
      {currentTab === "products" && (
        <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                  <th className="px-4 py-2 font-medium">Product Name</th>
                  <th className="px-4 py-2 font-medium">Description</th>
                  <th className="px-4 py-2 font-medium text-right">Total Active Staff</th>
                  {isSuperAdmin && (
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isSuperAdmin ? 4 : 3}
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
                      {isSuperAdmin && (
                        <td className="px-4 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditProduct(prod)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 px-2 py-1 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                          >
                            <Edit2 className="w-3 h-3" />
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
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
        description="Configure enterprise designation title and its role-level category"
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
              placeholder="e.g. Cashier, Field Recovery Agent, Loan Auditor"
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
              Role Level Category <span className="text-red-500">*</span>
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
            >
              <option value={RoleLevel.BRANCH_STAFF}>
                BRANCH_STAFF (Base Staff & Field Officers)
              </option>
              <option value={RoleLevel.BRANCH_MANAGER}>
                BRANCH_MANAGER (Branch Leadership & Tier 1 Approver)
              </option>
              <option value={RoleLevel.CLUSTER_MANAGER}>
                CLUSTER_MANAGER (Cluster Leadership & Tier 2 Approver)
              </option>
              <option value={RoleLevel.SUPER_ADMIN}>
                SUPER_ADMIN (Executive & HR System Control)
              </option>
            </select>
            <p className="text-[11px] text-neutral-500 font-mono mt-1">
              Determines system hierarchy, branch scoping, and leave approval chains.
            </p>
            {designationErrors.roleLevel && (
              <p className="text-[11px] text-red-600 mt-1">
                {designationErrors.roleLevel}
              </p>
            )}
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
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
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
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingProduct ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
