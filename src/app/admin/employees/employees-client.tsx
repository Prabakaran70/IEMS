"use client";

import React, { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RoleLevel, UserStatus } from "@prisma/client";
import {
  Users,
  Search,
  Filter,
  Download,
  UserPlus,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  ArrowRightLeft,
  Briefcase,
  Building2,
  GitBranch,
  Layers,
  Phone,
  Mail,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { SlideOver } from "@/components/ui/slide-over";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  createEmployeeAction,
  updateEmployeeAction,
  toggleEmployeeStatusAction,
} from "@/actions/employees";

interface DesignationOption {
  id: string;
  title: string;
  roleLevel: RoleLevel;
}

interface ClusterOption {
  id: string;
  name: string;
  branches: { id: string; name: string; code: string }[];
}

interface BranchOption {
  id: string;
  name: string;
  code: string;
  clusterId: string | null;
  cluster?: {
    id: string;
    name: string;
  } | null;
}

interface ProductOption {
  id: string;
  name: string;
}

interface AppRoleOption {
  id: string;
  name: string;
  description: string | null;
}

interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface EmployeeItem {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  designationId: string;
  designation: {
    id: string;
    title: string;
    roleLevel: RoleLevel;
  };
  appRoleId?: string | null;
  appRole?: {
    id: string;
    name: string;
  } | null;
  departmentId?: string | null;
  department?: {
    id: string;
    name: string;
    code: string;
  } | null;
  branchId: string | null;
  branch: {
    id: string;
    name: string;
    code: string;
    clusterId: string | null;
    cluster: {
      id: string;
      name: string;
    } | null;
  } | null;
  managedCluster: {
    id: string;
    name: string;
  } | null;
  productId: string | null;
  product: {
    id: string;
    name: string;
  } | null;
}

interface EmployeesClientProps {
  employees: EmployeeItem[];
  designations: DesignationOption[];
  clusters: ClusterOption[];
  branches: BranchOption[];
  products: ProductOption[];
  appRoles: AppRoleOption[];
  departments: DepartmentOption[];
  nextSuggestedEmpId: string;
  isSuperAdmin: boolean;
}

const statusBadgeStyles: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: "bg-emerald-50 text-emerald-800 border-emerald-200",
  [UserStatus.ON_LEAVE]: "bg-amber-50 text-amber-800 border-amber-200",
  [UserStatus.INACTIVE]: "bg-neutral-100 text-neutral-600 border-neutral-200",
};

const roleBadgeColors: Record<RoleLevel, string> = {
  [RoleLevel.SUPER_ADMIN]: "bg-neutral-900 text-white border-neutral-800",
  [RoleLevel.CLUSTER_MANAGER]: "bg-neutral-800 text-neutral-100 border-neutral-700",
  [RoleLevel.BRANCH_MANAGER]: "bg-neutral-200 text-neutral-900 border-neutral-300",
  [RoleLevel.BRANCH_STAFF]: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

export function EmployeesClient({
  employees,
  designations,
  clusters,
  branches,
  products,
  appRoles,
  departments,
  nextSuggestedEmpId,
  isSuperAdmin,
}: EmployeesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // URL-driven Filter States
  const clusterFilter = searchParams.get("cluster") || "ALL";
  const branchFilter = searchParams.get("branch") || "ALL";
  const productFilter = searchParams.get("product") || "ALL";
  const statusFilter = searchParams.get("status") || "ALL";
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  // Modals & Slide-overs
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);

  // Onboard Form State
  const [onboardForm, setOnboardForm] = useState<{
    name: string;
    employeeId: string;
    email: string;
    phone: string;
    password: string;
    designationId: string;
    appRoleId: string;
    departmentId: string;
    branchId: string;
    clusterId: string;
    productId: string;
    status: UserStatus;
  }>({
    name: "",
    employeeId: nextSuggestedEmpId,
    email: "",
    phone: "",
    password: "Password123!",
    designationId: designations[0]?.id || "",
    appRoleId: appRoles[0]?.id || "",
    departmentId: "",
    branchId: "",
    clusterId: clusters[0]?.id || "",
    productId: "",
    status: UserStatus.ACTIVE,
  });
  const [useDefaultPassword, setUseDefaultPassword] = useState(true);
  const [onboardErrors, setOnboardErrors] = useState<Record<string, string>>({});

  // Edit / Transfer Form State
  const [editForm, setEditForm] = useState<{
    name: string;
    email: string;
    phone: string;
    designationId: string;
    appRoleId: string;
    departmentId: string;
    branchId: string;
    clusterId: string;
    productId: string;
    status: UserStatus;
  }>({
    name: "",
    email: "",
    phone: "",
    designationId: "",
    appRoleId: "",
    departmentId: "",
    branchId: "",
    clusterId: "",
    productId: "",
    status: UserStatus.ACTIVE,
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  // Dynamic branch list for cluster filter
  const availableBranchesForFilter =
    clusterFilter === "ALL"
      ? branches
      : branches.filter((b) => b.clusterId === clusterFilter);

  // Update URL search parameters
  const updateParams = (updates: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, val]) => {
      if (!val || val === "ALL") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });
    router.push(`/admin/employees?${params.toString()}`);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    updateParams({ q: val.trim() });
  };

  const handleClusterFilterChange = (cId: string) => {
    // If cluster changes, reset branch filter if selected branch is outside this cluster
    updateParams({ cluster: cId, branch: "ALL" });
  };

  // Filtered Employees List
  const filteredEmployees = employees.filter((emp) => {
    // Cluster check: either through branch.clusterId or managedCluster.id
    const empClusterId = emp.branch?.clusterId || emp.managedCluster?.id || null;
    if (clusterFilter !== "ALL" && empClusterId !== clusterFilter) {
      return false;
    }

    if (branchFilter !== "ALL" && emp.branchId !== branchFilter) {
      return false;
    }

    if (productFilter !== "ALL" && emp.productId !== productFilter) {
      return false;
    }

    if (statusFilter !== "ALL" && emp.status !== statusFilter) {
      return false;
    }

    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchEmpId = emp.employeeId.toLowerCase().includes(q);
      const matchName = emp.name.toLowerCase().includes(q);
      const matchEmail = emp.email.toLowerCase().includes(q);
      const matchDes = emp.designation.title.toLowerCase().includes(q);
      const matchBranch = emp.branch?.name.toLowerCase().includes(q);
      if (!matchEmpId && !matchName && !matchEmail && !matchDes && !matchBranch) {
        return false;
      }
    }

    return true;
  });

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      "Emp ID",
      "Full Name",
      "Email",
      "Phone",
      "Designation",
      "Role Level",
      "Branch Code",
      "Branch Name",
      "Cluster",
      "Product Line",
      "Status",
    ];

    const rows = filteredEmployees.map((e) => [
      e.employeeId,
      `"${e.name}"`,
      e.email,
      e.phone || "",
      `"${e.designation.title}"`,
      e.designation.roleLevel,
      e.branch?.code || "",
      `"${e.branch?.name || ""}"`,
      `"${e.branch?.cluster?.name || e.managedCluster?.name || "HQ"}"`,
      `"${e.product?.name || "N/A"}"`,
      e.status,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Apex_HRMS_Employees_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Selected Designation in Onboard Form
  const selectedOnboardDesignation = designations.find(
    (d) => d.id === onboardForm.designationId
  );
  const onboardRoleLevel = selectedOnboardDesignation?.roleLevel || RoleLevel.BRANCH_STAFF;

  // Selected Designation in Edit Form
  const selectedEditDesignation = designations.find(
    (d) => d.id === editForm.designationId
  );
  const editRoleLevel = selectedEditDesignation?.roleLevel || RoleLevel.BRANCH_STAFF;

  // All branches flattened for dropdowns
  const allBranches = branches.map((b) => ({
    id: b.id,
    name: b.name,
    code: b.code,
    clusterId: b.clusterId,
    clusterName: b.cluster?.name || "Independent",
  }));

  // Open Onboard Slide-over
  const handleOpenOnboard = () => {
    const defaultDes = designations[0]?.id || "";
    setOnboardForm({
      name: "",
      employeeId: nextSuggestedEmpId,
      email: "",
      phone: "",
      password: "Password123!",
      designationId: defaultDes,
      appRoleId: appRoles[0]?.id || "",
      departmentId: "",
      branchId: allBranches[0]?.id || "",
      clusterId: clusters[0]?.id || "",
      productId: "",
      status: UserStatus.ACTIVE,
    });
    setUseDefaultPassword(true);
    setOnboardErrors({});
    setIsOnboardOpen(true);
  };

  // Open Edit / Transfer Modal
  const handleOpenEdit = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    setEditForm({
      name: emp.name,
      email: emp.email,
      phone: emp.phone || "",
      designationId: emp.designationId,
      appRoleId: emp.appRoleId || emp.appRole?.id || "",
      departmentId: emp.departmentId || emp.department?.id || "",
      branchId: emp.branchId || allBranches[0]?.id || "",
      clusterId: emp.managedCluster?.id || emp.branch?.clusterId || clusters[0]?.id || "",
      productId: emp.productId || "",
      status: emp.status,
    });
    setEditErrors({});
    setIsEditModalOpen(true);
  };

  // Submit Onboard
  const handleOnboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOnboardErrors({});

    startTransition(async () => {
      const payload = {
        ...onboardForm,
        password: useDefaultPassword ? "Password123!" : onboardForm.password,
      };

      const res = await createEmployeeAction(payload);
      if (res.success) {
        setIsOnboardOpen(false);
        toast.success(`Employee ${onboardForm.name} (${onboardForm.employeeId}) successfully onboarded.`);
        router.refresh();
      } else {
        if (res.fieldErrors) setOnboardErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Submit Edit / Transfer
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    setEditErrors({});

    startTransition(async () => {
      const payload = {
        id: editingEmployee.id,
        ...editForm,
      };

      const res = await updateEmployeeAction(payload);
      if (res.success) {
        setIsEditModalOpen(false);
        toast.success(`Employee record for ${editForm.name} updated successfully.`);
        router.refresh();
      } else {
        if (res.fieldErrors) setEditErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Quick Toggle Status
  const handleToggleStatus = (emp: EmployeeItem) => {
    if (!isSuperAdmin) return;
    const newStatus =
      emp.status === UserStatus.ACTIVE ? UserStatus.INACTIVE : UserStatus.ACTIVE;

    startTransition(async () => {
      const res = await toggleEmployeeStatusAction(emp.id, newStatus);
      if (res.success) {
        toast.success(`Status for ${emp.name} set to ${newStatus}.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update status");
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
        <div>
          <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
            Enterprise Employee Directory
          </h1>
          <p className="text-xs text-neutral-500 font-mono mt-0.5">
            Personnel registry, role tiers, branch assignments & lines of business
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-semibold shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-neutral-500" />
            Export CSV
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleOpenOnboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Onboard Employee
            </button>
          )}
        </div>
      </div>

      {/* MULTI-FILTER TOOLBAR */}
      <div className="bg-white p-2.5 rounded-md border border-neutral-200 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2">
          {/* Search Input */}
          <div className="relative md:col-span-1">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Emp ID, name, email..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900 placeholder:text-neutral-400"
            />
          </div>

          {/* Cluster Filter */}
          <div>
            <select
              value={clusterFilter}
              onChange={(e) => handleClusterFilterChange(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Clusters ({clusters.length})</option>
              {clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Branch Filter (Dynamic) */}
          <div>
            <select
              value={branchFilter}
              onChange={(e) => updateParams({ branch: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Branches ({availableBranchesForFilter.length})</option>
              {availableBranchesForFilter.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Product Filter */}
          <div>
            <select
              value={productFilter}
              onChange={(e) => updateParams({ product: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Lines of Business ({products.length})</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => updateParams({ status: e.target.value })}
              className="w-full px-2.5 py-1.5 text-xs rounded border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-800"
            >
              <option value="ALL">All Statuses</option>
              <option value={UserStatus.ACTIVE}>Active</option>
              <option value={UserStatus.ON_LEAVE}>On Leave</option>
              <option value={UserStatus.INACTIVE}>Inactive</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs font-mono text-neutral-500 pt-1 border-t border-neutral-100">
          <span>
            Matching Records: <strong className="text-neutral-900">{filteredEmployees.length}</strong> of {employees.length} personnel
          </span>
          {(clusterFilter !== "ALL" ||
            branchFilter !== "ALL" ||
            productFilter !== "ALL" ||
            statusFilter !== "ALL" ||
            searchQuery.trim() !== "") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                router.push("/admin/employees");
              }}
              className="text-neutral-700 hover:text-neutral-900 font-semibold underline text-[11px]"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* HIGH DENSITY EMPLOYEE TABLE */}
      <div className="bg-white border border-neutral-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-mono font-medium text-neutral-600 uppercase tracking-wider h-9">
                <th className="px-4 py-2 font-medium">Emp ID</th>
                <th className="px-4 py-2 font-medium">Name & Contact</th>
                <th className="px-4 py-2 font-medium">Designation</th>
                <th className="px-4 py-2 font-medium">Role Level</th>
                <th className="px-4 py-2 font-medium">Branch</th>
                <th className="px-4 py-2 font-medium">Cluster</th>
                <th className="px-4 py-2 font-medium">Product</th>
                <th className="px-4 py-2 font-medium">Status</th>
                {isSuperAdmin && (
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={isSuperAdmin ? 9 : 8}
                    className="px-4 py-10 text-center text-xs text-neutral-500 font-mono"
                  >
                    No employee records match the specified filters.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-neutral-50/80 transition-colors h-9"
                  >
                    <td className="px-4 py-1.5 font-mono font-bold text-neutral-900">
                      {emp.employeeId}
                    </td>
                    <td className="px-4 py-1.5">
                      <div className="font-semibold text-neutral-900 leading-tight">
                        {emp.name}
                      </div>
                      <div className="text-[10px] text-neutral-500 font-mono leading-none mt-0.5">
                        {emp.email}
                      </div>
                    </td>
                    <td className="px-4 py-1.5 font-medium text-neutral-800">
                      {emp.designation.title}
                    </td>
                    <td className="px-4 py-1.5">
                      {emp.appRole ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border bg-neutral-900 text-white border-neutral-800 font-mono">
                          {emp.appRole.name}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                            roleBadgeColors[emp.designation.roleLevel]
                          }`}
                        >
                          {emp.designation.roleLevel}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-neutral-700">
                      {emp.branch ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono font-medium text-neutral-900">
                            {emp.branch.code}
                          </span>
                          <span className="text-neutral-400">&bull;</span>
                          <span className="truncate max-w-[130px]">{emp.branch.name}</span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 font-mono text-[11px]">&mdash; HQ &mdash;</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5 text-neutral-600 font-medium">
                      {emp.branch?.cluster?.name ||
                        emp.managedCluster?.name || (
                          <span className="text-neutral-400 font-mono text-[11px]">HQ Root</span>
                        )}
                    </td>
                    <td className="px-4 py-1.5">
                      {emp.product ? (
                        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border bg-neutral-100 text-neutral-800 border-neutral-200">
                          {emp.product.name}
                        </span>
                      ) : (
                        <span className="text-neutral-400 font-mono text-[11px]">&mdash;</span>
                      )}
                    </td>
                    <td className="px-4 py-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border font-mono ${
                          statusBadgeStyles[emp.status]
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    {isSuperAdmin && (
                      <td className="px-4 py-1.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(emp)}
                            title={`Toggle status to ${
                              emp.status === UserStatus.ACTIVE ? "INACTIVE" : "ACTIVE"
                            }`}
                            className="p-1 rounded text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition-colors"
                          >
                            {emp.status === UserStatus.ACTIVE ? (
                              <ToggleRight className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <ToggleLeft className="w-4 h-4 text-neutral-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(emp)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-700 hover:text-neutral-900 px-2 py-0.5 rounded hover:bg-neutral-100 border border-neutral-200 transition-colors"
                          >
                            <ArrowRightLeft className="w-3 h-3 text-neutral-500" />
                            Edit / Transfer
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
        <div className="px-4 py-2 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-between text-[11px] font-mono text-neutral-500">
          <span>Enterprise staff registry &bull; Transfers preserve historical logs</span>
          <span>Role-scoped directory view</span>
        </div>
      </div>

      {/* SLIDE-OVER: ONBOARD EMPLOYEE */}
      <SlideOver
        isOpen={isOnboardOpen}
        onClose={() => setIsOnboardOpen(false)}
        title="Onboard Enterprise Personnel"
        description="Register a new employee, configure their role level, and assign branch or cluster"
        width="max-w-xl"
      >
        <form onSubmit={handleOnboardSubmit} className="space-y-4">
          {/* Section: Personal Info */}
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight mb-2.5 pb-1 border-b border-neutral-200">
              1. Personal Credentials & Identity
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={onboardForm.name}
                  onChange={(e) =>
                    setOnboardForm({ ...onboardForm, name: e.target.value })
                  }
                  placeholder="e.g. Anand Kumar"
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  required
                />
                {onboardErrors.name && (
                  <p className="text-[11px] text-red-600 mt-1">
                    {onboardErrors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Employee ID <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={onboardForm.employeeId}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        employeeId: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="e.g. EMP-007"
                    className="w-full px-3 py-2 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
                    Auto-generated suggestion (editable)
                  </p>
                  {onboardErrors.employeeId && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {onboardErrors.employeeId}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={onboardForm.email}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, email: e.target.value })
                    }
                    placeholder="e.g. anand@company.com"
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  {onboardErrors.email && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {onboardErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={onboardForm.phone}
                  onChange={(e) =>
                    setOnboardForm({ ...onboardForm, phone: e.target.value })
                  }
                  placeholder="+91-9876543210"
                  className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                />
                {onboardErrors.phone && (
                  <p className="text-[11px] text-red-600 mt-1">
                    {onboardErrors.phone}
                  </p>
                )}
              </div>

              {/* Password option */}
              <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-neutral-800 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-neutral-500" />
                    Authentication Password
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-neutral-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useDefaultPassword}
                      onChange={(e) => setUseDefaultPassword(e.target.checked)}
                      className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
                    />
                    <span>Use default (Password123!)</span>
                  </label>
                </div>
                {!useDefaultPassword && (
                  <input
                    type="password"
                    value={onboardForm.password}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        password: e.target.value,
                      })
                    }
                    placeholder="Enter custom password..."
                    className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section: Role & Organization Configuration */}
          <div>
            <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-tight mb-2.5 pb-1 border-b border-neutral-200">
              2. Role & Hierarchy Placement
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Designation <span className="text-red-500">*</span>
                </label>
                <select
                  value={onboardForm.designationId}
                  onChange={(e) =>
                    setOnboardForm({
                      ...onboardForm,
                      designationId: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  required
                >
                  {designations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.roleLevel})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-mono mt-1">
                  Detected Role Level:{" "}
                  <strong className="text-neutral-900">
                    {onboardRoleLevel}
                  </strong>
                </p>
                {onboardErrors.designationId && (
                  <p className="text-[11px] text-red-600 mt-1">
                    {onboardErrors.designationId}
                  </p>
                )}
              </div>

              {/* App Role Selection */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  App Role (Permissions & Menus)
                </label>
                <select
                  value={onboardForm.appRoleId}
                  onChange={(e) =>
                    setOnboardForm({
                      ...onboardForm,
                      appRoleId: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                >
                  <option value="">-- Standard Staff (No Special Role) --</option>
                  {appRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-neutral-500 font-mono mt-1">
                  Grants administrative software permissions and navigation menus.
                </p>
              </div>

              {/* Corporate Department */}
              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Corporate Department (Optional)
                  </label>
                  <select
                    value={onboardForm.departmentId}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        departmentId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  >
                    <option value="">-- None / Branch Staff --</option>
                    {departments.map((dep) => (
                      <option key={dep.id} value={dep.id}>
                        {dep.code} - {dep.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Branch Selection: Visible & required ONLY IF roleLevel is BRANCH_MANAGER or BRANCH_STAFF */}
              {(onboardRoleLevel === RoleLevel.BRANCH_MANAGER ||
                onboardRoleLevel === RoleLevel.BRANCH_STAFF) && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Stationed Branch <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={onboardForm.branchId}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        branchId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  >
                    <option value="">-- Select Assigned Branch --</option>
                    {allBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} - {b.name} ({b.clusterName})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-neutral-500 font-mono mt-1">
                    Required for Branch Managers and Branch Staff personnel.
                  </p>
                  {onboardErrors.branchId && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {onboardErrors.branchId}
                    </p>
                  )}
                </div>
              )}

              {/* Cluster Selection: Visible & required ONLY IF roleLevel is CLUSTER_MANAGER */}
              {onboardRoleLevel === RoleLevel.CLUSTER_MANAGER && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Assigned Cluster <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={onboardForm.clusterId}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        clusterId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  >
                    <option value="">-- Select Regional Cluster --</option>
                    {clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-neutral-500 font-mono mt-1">
                    Required for regional Cluster Managers.
                  </p>
                  {onboardErrors.clusterId && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {onboardErrors.clusterId}
                    </p>
                  )}
                </div>
              )}

              {/* Product Selection: Visible for branch staff to link them to lines of business */}
              {onboardRoleLevel === RoleLevel.BRANCH_STAFF && (
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Assigned Line of Business / Product
                  </label>
                  <select
                    value={onboardForm.productId}
                    onChange={(e) =>
                      setOnboardForm({
                        ...onboardForm,
                        productId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  >
                    <option value="">-- General / Multi-Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-neutral-500 font-mono mt-1">
                    Links staff member to specific portfolio (e.g. Gold Loan, Microfinance).
                  </p>
                  {onboardErrors.productId && (
                    <p className="text-[11px] text-red-600 mt-1">
                      {onboardErrors.productId}
                    </p>
                  )}
                </div>
              )}

              {/* Status Toggle */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Account Status
                </label>
                <select
                  value={onboardForm.status}
                  onChange={(e) =>
                    setOnboardForm({
                      ...onboardForm,
                      status: e.target.value as UserStatus,
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                >
                  <option value={UserStatus.ACTIVE}>ACTIVE (Can punch and access portal)</option>
                  <option value={UserStatus.INACTIVE}>INACTIVE (Deactivated account)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsOnboardOpen(false)}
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
              Complete Onboarding
            </button>
          </div>
        </form>
      </SlideOver>

      {/* MODAL: EDIT / TRANSFER EMPLOYEE */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={
          editingEmployee
            ? `Edit & Branch Transfer: ${editingEmployee.name} (${editingEmployee.employeeId})`
            : "Edit Personnel"
        }
        description="Safely transfer employee branch assignment and update profile attributes"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
              {editErrors.name && (
                <p className="text-[11px] text-red-600 mt-1">
                  {editErrors.name}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) =>
                  setEditForm({ ...editForm, email: e.target.value })
                }
                className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                required
              />
              {editErrors.email && (
                <p className="text-[11px] text-red-600 mt-1">
                  {editErrors.email}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Phone
              </label>
              <input
                type="tel"
                value={editForm.phone}
                onChange={(e) =>
                  setEditForm({ ...editForm, phone: e.target.value })
                }
                className="w-full px-3 py-1.5 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Account Status
              </label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    status: e.target.value as UserStatus,
                  })
                }
                className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value={UserStatus.ACTIVE}>ACTIVE</option>
                <option value={UserStatus.ON_LEAVE}>ON LEAVE</option>
                <option value={UserStatus.INACTIVE}>INACTIVE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              Designation
            </label>
            <select
              value={editForm.designationId}
              onChange={(e) =>
                setEditForm({ ...editForm, designationId: e.target.value })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              {designations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.roleLevel})
                </option>
              ))}
            </select>
          </div>

          {/* App Role Selection (Edit) */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">
              App Role (System Permissions)
            </label>
            <select
              value={editForm.appRoleId}
              onChange={(e) =>
                setEditForm({ ...editForm, appRoleId: e.target.value })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value="">-- Standard Staff (No Special Role) --</option>
              {appRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Department Selection (Edit) */}
          {departments.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Corporate Department
              </label>
              <select
                value={editForm.departmentId}
                onChange={(e) =>
                  setEditForm({ ...editForm, departmentId: e.target.value })
                }
                className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value="">-- None / Branch Staff --</option>
                {departments.map((dep) => (
                  <option key={dep.id} value={dep.id}>
                    {dep.code} - {dep.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Transfer Branch Section */}
          <div className="p-3 bg-neutral-50 rounded-md border border-neutral-200 space-y-2">
            <span className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-neutral-600" />
              Branch Assignment & Personnel Transfer
            </span>
            <select
              value={editForm.branchId}
              onChange={(e) =>
                setEditForm({ ...editForm, branchId: e.target.value })
              }
              className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
            >
              <option value="">-- HQ / None --</option>
              {allBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} - {b.name} ({b.clusterName})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-neutral-500 font-mono">
              Transferring branch reassigns location membership immediately. Historical attendance records and leaves remain strictly preserved.
            </p>
            {editErrors.branchId && (
              <p className="text-[11px] text-red-600 mt-1">
                {editErrors.branchId}
              </p>
            )}
          </div>

          {/* Line of Business */}
          {editRoleLevel === RoleLevel.BRANCH_STAFF && (
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Product Line
              </label>
              <select
                value={editForm.productId}
                onChange={(e) =>
                  setEditForm({ ...editForm, productId: e.target.value })
                }
                className="w-full px-3 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
              >
                <option value="">-- None / General --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-neutral-900 text-white hover:bg-neutral-800 text-xs font-semibold shadow-xs disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save & Execute Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
