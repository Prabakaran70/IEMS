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
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Sliders,
} from "lucide-react";
import { SlideOver } from "@/components/ui/slide-over";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  createEmployeeAction,
  updateEmployeeAction,
  toggleEmployeeStatusAction,
} from "@/actions/employees";

// Helper to suggest appropriate AppRole given a designation title
function getSuggestedAppRoleId(
  designationTitle: string,
  rolesList: { id: string; name: string }[]
): string {
  const title = (designationTitle || "").toLowerCase().trim();
  if (title.includes("hr manager") || title.includes("head of hr")) {
    const r = rolesList.find((role) => role.name.toLowerCase().includes("hr manager"));
    if (r) return r.id;
  }
  if (title.includes("assistant hr") || title.includes("hr executive") || title.includes("hr officer")) {
    const r = rolesList.find((role) => role.name.toLowerCase().includes("hr executive"));
    if (r) return r.id;
  }
  if (title.includes("it ") || title.includes("systems") || title.includes("it manager")) {
    const r = rolesList.find((role) => role.name.toLowerCase().includes("it manager"));
    if (r) return r.id;
  }
  if (title.includes("operation") || title.includes("admin manager") || title.includes("administration")) {
    const r = rolesList.find((role) => role.name.toLowerCase().includes("operations"));
    if (r) return r.id;
  }
  return ""; // Standard staff (Base Access)
}

// Helper to provide human-readable permission badge and explanation
function getPermissionSummary(
  appRoleId: string,
  rolesList: { id: string; name: string }[],
  designationTitle: string
) {
  const role = rolesList.find((r) => r.id === appRoleId);
  const roleName = role ? role.name.toLowerCase() : "";
  const dTitle = (designationTitle || "").toLowerCase();

  if (roleName.includes("hr manager") || dTitle.includes("hr manager")) {
    return {
      badge: "HR Manager Privileges",
      desc: "Full HR authority: Directory management, onboarding, leaves & attendance oversight.",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-300",
      boxColor: "bg-emerald-50/70 border-emerald-200",
    };
  }
  if (roleName.includes("hr executive") || dTitle.includes("assistant hr") || dTitle.includes("hr executive")) {
    return {
      badge: "HR Executive / Staff Access",
      desc: "Department staff access: View department colleagues, log requests & attendance.",
      badgeColor: "bg-blue-100 text-blue-800 border-blue-300",
      boxColor: "bg-blue-50/70 border-blue-200",
    };
  }
  if (roleName.includes("it manager") || dTitle.includes("it")) {
    return {
      badge: "IT Manager Privileges",
      desc: "Technical authority: IT asset management, hardware stock & support tickets.",
      badgeColor: "bg-purple-100 text-purple-800 border-purple-300",
      boxColor: "bg-purple-50/70 border-purple-200",
    };
  }
  if (roleName.includes("operations") || dTitle.includes("operation") || dTitle.includes("admin")) {
    return {
      badge: "Operations Management",
      desc: "Operational desk: Process office requisitions and oversee branch operations.",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
      boxColor: "bg-amber-50/70 border-amber-200",
    };
  }
  return {
    badge: "Standard Staff Access",
    desc: "Standard self-service: Daily attendance punch, personal leave requests, and branch desk.",
    badgeColor: "bg-neutral-100 text-neutral-800 border-neutral-300",
    boxColor: "bg-neutral-50 border-neutral-200",
  };
}

// Categorize designations into primary (department-specific) and secondary designations
function getDepartmentDesignations(
  deptId: string | undefined | null,
  deptCodeOrName: string,
  allDes: DesignationOption[]
) {
  // If deptId is provided and matching designations exist linked in DB
  if (deptId) {
    const primary = allDes.filter((x) => x.departmentId === deptId);
    if (primary.length > 0) {
      const secondary = allDes.filter((x) => x.departmentId !== deptId);
      return { primary, secondary };
    }
  }

  // Fallback to name/code heuristic if departmentId is unassigned or empty
  const d = (deptCodeOrName || "").toLowerCase();
  let filterFn: (x: DesignationOption) => boolean = () => true;

  if (d.includes("hr") || d.includes("human resources")) {
    filterFn = (x) => x.title.toLowerCase().includes("hr");
  } else if (d.includes("it") || d.includes("information technology")) {
    filterFn = (x) => x.title.toLowerCase().includes("it") || x.title.toLowerCase().includes("system");
  } else if (d.includes("fin") || d.includes("finance") || d.includes("account")) {
    filterFn = (x) => x.title.toLowerCase().includes("fin") || x.title.toLowerCase().includes("account");
  } else if (d.includes("admin")) {
    filterFn = (x) => x.title.toLowerCase().includes("admin");
  } else if (d.includes("ops") || d.includes("operation")) {
    filterFn = (x) => x.title.toLowerCase().includes("operation");
  }

  const primary = allDes.filter(filterFn);
  const secondary = allDes.filter((x) => !filterFn(x));

  return { primary, secondary };
}

interface DesignationOption {
  id: string;
  title: string;
  roleLevel: RoleLevel;
  departmentId?: string | null;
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
  canManageEmployees?: boolean;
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
  canManageEmployees = false,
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
    workLocation: "HEAD_OFFICE" | "BRANCH";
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
    appRoleId: getSuggestedAppRoleId(designations[0]?.title || "", appRoles),
    departmentId: departments[0]?.id || "",
    workLocation: "HEAD_OFFICE",
    branchId: "",
    clusterId: clusters[0]?.id || "",
    productId: "",
    status: UserStatus.ACTIVE,
  });
  const [useDefaultPassword, setUseDefaultPassword] = useState(true);
  const [showAdvancedRoles, setShowAdvancedRoles] = useState(false);
  const [showAdvancedEditRoles, setShowAdvancedEditRoles] = useState(false);
  const [onboardErrors, setOnboardErrors] = useState<Record<string, string>>({});

  // Edit / Transfer Form State
  const [editForm, setEditForm] = useState<{
    name: string;
    email: string;
    phone: string;
    designationId: string;
    appRoleId: string;
    departmentId: string;
    workLocation: "HEAD_OFFICE" | "BRANCH";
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
    workLocation: "BRANCH",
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
    const defaultDept = departments[0]?.id || "";
    const deptObj = departments.find((d) => d.id === defaultDept);
    const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
    const defaultDes = desList.primary[0]?.id || designations[0]?.id || "";
    const defaultDesObj = designations.find((d) => d.id === defaultDes);
    const suggestedRole = getSuggestedAppRoleId(defaultDesObj?.title || "", appRoles);

    setOnboardForm({
      name: "",
      employeeId: nextSuggestedEmpId,
      email: "",
      phone: "",
      password: "Password123!",
      designationId: defaultDes,
      appRoleId: suggestedRole,
      departmentId: defaultDept,
      workLocation: "HEAD_OFFICE",
      branchId: "",
      clusterId: clusters[0]?.id || "",
      productId: "",
      status: UserStatus.ACTIVE,
    });
    setUseDefaultPassword(true);
    setShowAdvancedRoles(false);
    setOnboardErrors({});
    setIsOnboardOpen(true);
  };

  // Open Edit / Transfer Modal
  const handleOpenEdit = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    const empLocation = emp.branchId ? "BRANCH" : "HEAD_OFFICE";
    setEditForm({
      name: emp.name,
      email: emp.email,
      phone: emp.phone || "",
      designationId: emp.designationId,
      appRoleId: emp.appRoleId || emp.appRole?.id || "",
      departmentId: emp.departmentId || emp.department?.id || "",
      workLocation: empLocation,
      branchId: emp.branchId || "",
      clusterId: emp.managedCluster?.id || emp.branch?.clusterId || clusters[0]?.id || "",
      productId: emp.productId || "",
      status: emp.status,
    });
    setShowAdvancedEditRoles(false);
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
          {canManageEmployees && (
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

      {/* Super Admin Executive Read-Only Notice */}
      {isSuperAdmin && (
        <div className="p-2.5 bg-neutral-100 border border-neutral-200 rounded-md text-xs text-neutral-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-neutral-600" />
            <span>
              <strong>Executive Read-Only View</strong>: Personnel directory is visible across all branches. Employee onboarding, editing, and transfers are managed by Corporate HR.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold text-neutral-600 bg-white px-2 py-0.5 rounded border border-neutral-200">
            Read Only
          </span>
        </div>
      )}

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
                {canManageEmployees && (
                  <th className="px-4 py-2 font-medium text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManageEmployees ? 9 : 8}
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
                    {canManageEmployees && (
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
        title="Add New Employee"
        description="Quickly set up employee details, workplace, and role"
        width="max-w-xl"
      >
        <form onSubmit={handleOnboardSubmit} className="space-y-4">
          {/* Card 1: Personal Credentials & Identity */}
          <div className="bg-white border border-neutral-200 rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-neutral-600" />
                1. Personal Details
              </span>
              <span className="text-[10px] text-neutral-400 font-mono">Step 1 of 2</span>
            </div>

            {/* Row 1: Full Name & Employee ID */}
            <div className="grid grid-cols-2 gap-3">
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
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  required
                />
                {onboardErrors.name && (
                  <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.name}</p>
                )}
              </div>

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
                  className="w-full px-2.5 py-1.5 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  required
                />
                {onboardErrors.employeeId && (
                  <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.employeeId}</p>
                )}
              </div>
            </div>

            {/* Row 2: Email Address & Phone Number */}
            <div className="grid grid-cols-2 gap-3">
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
                  placeholder="anand@company.com"
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  required
                />
                {onboardErrors.email && (
                  <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.email}</p>
                )}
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
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                />
                {onboardErrors.phone && (
                  <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.phone}</p>
                )}
              </div>
            </div>

            {/* Row 3: Initial Password */}
            <div className="pt-1 flex items-center justify-between text-xs text-neutral-600">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useDefaultPassword}
                  onChange={(e) => setUseDefaultPassword(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-0"
                />
                <span className="font-medium text-neutral-800">Use default password</span>
                <span className="font-mono text-neutral-400 text-[11px]">(Password123!)</span>
              </label>

              {!useDefaultPassword && (
                <div className="w-1/2">
                  <input
                    type="password"
                    value={onboardForm.password}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, password: e.target.value })
                    }
                    placeholder="Enter custom password..."
                    className="w-full px-2.5 py-1 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Workplace & Job Placement */}
          <div className="bg-white border border-neutral-200 rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-600" />
                2. Workplace & Role Assignment
              </span>
              <span className="text-[10px] text-neutral-400 font-mono">Step 2 of 2</span>
            </div>

            {/* Segmented Location Selector */}
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Work Location <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const deptId = onboardForm.departmentId || departments[0]?.id || "";
                    const deptObj = departments.find((d) => d.id === deptId);
                    const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
                    const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
                    const newDesObj = designations.find((d) => d.id === newDesId);
                    const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                    setOnboardForm((prev) => ({
                      ...prev,
                      workLocation: "HEAD_OFFICE",
                      branchId: "",
                      departmentId: deptId,
                      designationId: newDesId,
                      appRoleId: suggestedRole,
                    }));
                  }}
                  className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${
                    onboardForm.workLocation === "HEAD_OFFICE"
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-xs"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Head Office (HQ Desk)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const branchDesList = designations.filter((d) => !d.departmentId);
                    const branchDes = (branchDesList.length > 0 ? branchDesList : designations).find(
                      (d) => d.roleLevel === RoleLevel.BRANCH_STAFF && !d.title.toLowerCase().includes("hr") && !d.title.toLowerCase().includes("admin")
                    );
                    const newDesId = branchDes?.id || branchDesList[0]?.id || designations[0]?.id || "";
                    const newDesObj = designations.find((d) => d.id === newDesId);
                    const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                    setOnboardForm((prev) => ({
                      ...prev,
                      workLocation: "BRANCH",
                      branchId: prev.branchId || allBranches[0]?.id || "",
                      departmentId: "",
                      designationId: newDesId,
                      appRoleId: suggestedRole,
                    }));
                  }}
                  className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${
                    onboardForm.workLocation === "BRANCH"
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-xs"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Regional Branch
                </button>
              </div>
            </div>

            {/* FLOW A: HEAD OFFICE */}
            {onboardForm.workLocation === "HEAD_OFFICE" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  {/* Department */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Corporate Department <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={onboardForm.departmentId}
                      onChange={(e) => {
                        const newDeptId = e.target.value;
                        const deptObj = departments.find((d) => d.id === newDeptId);
                        const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
                        const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setOnboardForm({
                          ...onboardForm,
                          departmentId: newDeptId,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      <option value="">-- Select Department --</option>
                      {departments.map((dep) => (
                        <option key={dep.id} value={dep.id}>
                          {dep.name} ({dep.code})
                        </option>
                      ))}
                    </select>
                    {onboardErrors.departmentId && (
                      <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.departmentId}</p>
                    )}
                  </div>

                  {/* Designation */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Official Designation <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={onboardForm.designationId}
                      onChange={(e) => {
                        const newDesId = e.target.value;
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setOnboardForm({
                          ...onboardForm,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      {(() => {
                        const currentDept = departments.find((d) => d.id === onboardForm.departmentId);
                        const { primary, secondary } = getDepartmentDesignations(
                          currentDept?.id,
                          currentDept?.code || currentDept?.name || "",
                          designations
                        );

                        return (
                          <>
                            {primary.length > 0 && (
                              <optgroup label={`${currentDept?.name || "Department"} Roles`}>
                                {primary.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.title}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {secondary.length > 0 && (
                              <optgroup label="Other Corporate Designations">
                                {secondary.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.title}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </>
                        );
                      })()}
                    </select>
                    {onboardErrors.designationId && (
                      <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.designationId}</p>
                    )}
                  </div>
                </div>

                {/* Plain-English Permission Explanation Banner */}
                {(() => {
                  const perm = getPermissionSummary(
                    onboardForm.appRoleId,
                    appRoles,
                    selectedOnboardDesignation?.title || ""
                  );
                  return (
                    <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
                      <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-neutral-900">Configured Access:</span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                            {perm.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                          {perm.desc}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* FLOW B: REGIONAL BRANCH */}
            {onboardForm.workLocation === "BRANCH" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  {/* Branch */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Assigned Branch <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={onboardForm.branchId}
                      onChange={(e) =>
                        setOnboardForm({ ...onboardForm, branchId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      <option value="">-- Select Branch --</option>
                      {allBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                    {onboardErrors.branchId && (
                      <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.branchId}</p>
                    )}
                  </div>

                  {/* Branch Designation */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Branch Designation <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={onboardForm.designationId}
                      onChange={(e) => {
                        const newDesId = e.target.value;
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setOnboardForm({
                          ...onboardForm,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      {(() => {
                        const branchDesList = designations.filter((d) => !d.departmentId);
                        const displayDes = branchDesList.length > 0 ? branchDesList : designations;
                        return displayDes.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ));
                      })()}
                    </select>
                    {onboardErrors.designationId && (
                      <p className="text-[10px] text-red-600 mt-0.5">{onboardErrors.designationId}</p>
                    )}
                  </div>
                </div>

                {/* If Cluster Manager: cluster selector */}
                {onboardRoleLevel === RoleLevel.CLUSTER_MANAGER && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Managed Cluster <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={onboardForm.clusterId}
                      onChange={(e) =>
                        setOnboardForm({ ...onboardForm, clusterId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      <option value="">-- Select Cluster --</option>
                      {clusters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Product Line */}
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Product Line (Optional)
                  </label>
                  <select
                    value={onboardForm.productId}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, productId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  >
                    <option value="">-- General / Multi-Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Optional Collapsible: Advanced Software Permissions */}
            <div className="pt-1 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowAdvancedRoles(!showAdvancedRoles)}
                className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-neutral-800 transition-colors py-1"
              >
                <Sliders className="w-3.5 h-3.5 text-neutral-400" />
                <span>{showAdvancedRoles ? "Hide Advanced Permissions" : "Customize Portal Permissions (Optional)"}</span>
                {showAdvancedRoles ? (
                  <ChevronDown className="w-3 h-3 text-neutral-400" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-neutral-400" />
                )}
              </button>

              {showAdvancedRoles && (
                <div className="mt-2 p-2.5 bg-neutral-50 rounded-md border border-neutral-200 space-y-2">
                  <label className="block text-xs font-semibold text-neutral-800">
                    Software Role & System Permissions (App Role)
                  </label>
                  <select
                    value={onboardForm.appRoleId}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, appRoleId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  >
                    <option value="">-- Standard Staff (Base Access) --</option>
                    {appRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-neutral-500">
                    Only change this if you specifically want to override the default permissions for this designation.
                  </p>
                </div>
              )}
            </div>

            {/* Account Status */}
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-700">Account Status</span>
              <select
                value={onboardForm.status}
                onChange={(e) =>
                  setOnboardForm({
                    ...onboardForm,
                    status: e.target.value as UserStatus,
                  })
                }
                className="px-2.5 py-1 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
              >
                <option value={UserStatus.ACTIVE}>Active</option>
                <option value={UserStatus.INACTIVE}>Inactive</option>
              </select>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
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
            ? `Edit & Transfer: ${editingEmployee.name} (${editingEmployee.employeeId})`
            : "Edit Personnel"
        }
        description="Update profile attributes, job designation, and branch or department assignment"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {/* Card 1: Personal Details */}
          <div className="bg-white border border-neutral-200 rounded-lg p-3.5 space-y-3">
            <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-neutral-100">
              <Users className="w-3.5 h-3.5 text-neutral-600" />
              1. Employee Identity
            </span>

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
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  required
                />
                {editErrors.name && (
                  <p className="text-[10px] text-red-600 mt-0.5">{editErrors.name}</p>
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
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  required
                />
                {editErrors.email && (
                  <p className="text-[10px] text-red-600 mt-0.5">{editErrors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm({ ...editForm, phone: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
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
                  className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                >
                  <option value={UserStatus.ACTIVE}>Active</option>
                  <option value={UserStatus.ON_LEAVE}>On Leave</option>
                  <option value={UserStatus.INACTIVE}>Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 2: Workplace & Job Placement */}
          <div className="bg-white border border-neutral-200 rounded-lg p-3.5 space-y-3">
            <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-neutral-100">
              <Building2 className="w-3.5 h-3.5 text-neutral-600" />
              2. Workplace & Role Assignment
            </span>

            {/* Location track segmented buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditForm({
                    ...editForm,
                    workLocation: "HEAD_OFFICE",
                    branchId: "",
                    departmentId: editForm.departmentId || departments[0]?.id || "",
                  })
                }
                className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${
                  editForm.workLocation === "HEAD_OFFICE"
                    ? "border-neutral-900 bg-neutral-900 text-white shadow-xs"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Head Office (HQ Desk)
              </button>

              <button
                type="button"
                onClick={() =>
                  setEditForm({
                    ...editForm,
                    workLocation: "BRANCH",
                    branchId: editForm.branchId || allBranches[0]?.id || "",
                    departmentId: "",
                  })
                }
                className={`flex items-center justify-center gap-2 p-2 rounded-md border text-xs font-semibold transition-all ${
                  editForm.workLocation === "BRANCH"
                    ? "border-neutral-900 bg-neutral-900 text-white shadow-xs"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                Regional Branch
              </button>
            </div>

            {/* HEAD OFFICE assignment */}
            {editForm.workLocation === "HEAD_OFFICE" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Corporate Department <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={editForm.departmentId}
                      onChange={(e) => {
                        const newDeptId = e.target.value;
                        const deptObj = departments.find((d) => d.id === newDeptId);
                        const desList = getDepartmentDesignations(deptObj?.id, deptObj?.code || deptObj?.name || "", designations);
                        const newDesId = desList.primary[0]?.id || designations[0]?.id || "";
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setEditForm({
                          ...editForm,
                          departmentId: newDeptId,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      <option value="">-- Select Department --</option>
                      {departments.map((dep) => (
                        <option key={dep.id} value={dep.id}>
                          {dep.name} ({dep.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Official Designation <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={editForm.designationId}
                      onChange={(e) => {
                        const newDesId = e.target.value;
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setEditForm({
                          ...editForm,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      {(() => {
                        const currentDept = departments.find((d) => d.id === editForm.departmentId);
                        const { primary, secondary } = getDepartmentDesignations(
                          currentDept?.id,
                          currentDept?.code || currentDept?.name || "",
                          designations
                        );

                        return (
                          <>
                            {primary.length > 0 && (
                              <optgroup label={`${currentDept?.name || "Department"} Roles`}>
                                {primary.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.title}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {secondary.length > 0 && (
                              <optgroup label="Other Corporate Designations">
                                {secondary.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.title}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </>
                        );
                      })()}
                    </select>
                  </div>
                </div>

                {/* Permission Banner */}
                {(() => {
                  const perm = getPermissionSummary(
                    editForm.appRoleId,
                    appRoles,
                    selectedEditDesignation?.title || ""
                  );
                  return (
                    <div className={`p-2.5 rounded-md border flex items-start gap-2.5 ${perm.boxColor}`}>
                      <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-neutral-900">Configured Access:</span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${perm.badgeColor}`}>
                            {perm.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed">
                          {perm.desc}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* BRANCH assignment */}
            {editForm.workLocation === "BRANCH" && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Assigned Branch <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={editForm.branchId}
                      onChange={(e) =>
                        setEditForm({ ...editForm, branchId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      <option value="">-- Select Branch --</option>
                      {allBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Branch Designation <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={editForm.designationId}
                      onChange={(e) => {
                        const newDesId = e.target.value;
                        const newDesObj = designations.find((d) => d.id === newDesId);
                        const suggestedRole = getSuggestedAppRoleId(newDesObj?.title || "", appRoles);

                        setEditForm({
                          ...editForm,
                          designationId: newDesId,
                          appRoleId: suggestedRole,
                        });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                      required
                    >
                      {(() => {
                        const branchDesList = designations.filter((d) => !d.departmentId);
                        const displayDes = branchDesList.length > 0 ? branchDesList : designations;
                        return displayDes.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ));
                      })()}
                    </select>
                  </div>
                </div>

                {/* Product Line */}
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Product Line (Optional)
                  </label>
                  <select
                    value={editForm.productId}
                    onChange={(e) =>
                      setEditForm({ ...editForm, productId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  >
                    <option value="">-- General / Multi-Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Optional Collapsible: Advanced Software Permissions */}
            <div className="pt-1 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setShowAdvancedEditRoles(!showAdvancedEditRoles)}
                className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 hover:text-neutral-800 transition-colors py-1"
              >
                <Sliders className="w-3.5 h-3.5 text-neutral-400" />
                <span>{showAdvancedEditRoles ? "Hide Advanced Permissions" : "Customize Portal Permissions (Optional)"}</span>
                {showAdvancedEditRoles ? (
                  <ChevronDown className="w-3 h-3 text-neutral-400" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-neutral-400" />
                )}
              </button>

              {showAdvancedEditRoles && (
                <div className="mt-2 p-2.5 bg-neutral-50 rounded-md border border-neutral-200 space-y-2">
                  <label className="block text-xs font-semibold text-neutral-800">
                    Software Role & System Permissions (App Role)
                  </label>
                  <select
                    value={editForm.appRoleId}
                    onChange={(e) =>
                      setEditForm({ ...editForm, appRoleId: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900 text-neutral-900"
                  >
                    <option value="">-- Standard Staff (Base Access) --</option>
                    {appRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-neutral-500">
                    Only change this if you specifically want to override the default permissions for this designation.
                  </p>
                </div>
              )}
            </div>

            <p className="text-[10px] text-neutral-400 font-mono pt-1">
              Transferring location reassigns membership immediately. Historical attendance records and leaves remain strictly preserved.
            </p>
            {editErrors.branchId && (
              <p className="text-[11px] text-red-600 mt-1">{editErrors.branchId}</p>
            )}
          </div>

          {/* Form Actions */}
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
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
