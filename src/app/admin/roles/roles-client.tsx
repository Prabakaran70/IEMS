"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Shield,
  Plus,
  Search,
  Users,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
  Layers,
  Sparkles,
  Info,
  Laptop,
  Briefcase,
  Building2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  createRoleAction,
  updateRoleAction,
  deleteRoleAction,
} from "@/actions/roles";

export interface RoleWithCount {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  canViewEmployees: boolean;
  canCreateEmployees: boolean;
  canEditEmployees: boolean;
  canDeleteEmployees: boolean;
  canViewBranches: boolean;
  canCreateBranches: boolean;
  canEditBranches: boolean;
  canDeleteBranches: boolean;
  canViewAttendance: boolean;
  canExportAttendance: boolean;
  scopeAttendanceAll: boolean;
  canViewLeaves: boolean;
  canApproveLeaves: boolean;
  scopeLeavesAll: boolean;
  canViewOnDuty: boolean;
  canApproveOnDuty: boolean;
  scopeOnDutyAll: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
  canManageRoles: boolean;
  canManageDepartments: boolean;
  canViewAssets: boolean;
  canRequestAssets: boolean;
  canApproveL1Assets: boolean;
  canApproveL2Assets: boolean;
  canManageAssetPayments: boolean;
  canManageInventory: boolean;
  _count: {
    users: number;
  };
}

export interface DesignationRoleOption {
  id: string;
  title: string;
  roleLevel: string;
  departmentId: string | null;
  department?: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface DepartmentRoleOption {
  id: string;
  name: string;
  code: string;
}

interface RolesClientProps {
  roles: RoleWithCount[];
  designations?: DesignationRoleOption[];
  departments?: DepartmentRoleOption[];
  isSuperAdmin?: boolean;
  canManageRoles?: boolean;
}

const defaultRoleForm = {
  name: "",
  description: "",
  canViewEmployees: true,
  canCreateEmployees: false,
  canEditEmployees: false,
  canDeleteEmployees: false,
  canViewBranches: true,
  canCreateBranches: false,
  canEditBranches: false,
  canDeleteBranches: false,
  canViewAttendance: true,
  canExportAttendance: false,
  scopeAttendanceAll: false,
  canViewLeaves: true,
  canApproveLeaves: false,
  scopeLeavesAll: false,
  canViewOnDuty: true,
  canApproveOnDuty: false,
  scopeOnDutyAll: false,
  canViewReports: false,
  canExportReports: false,
  canManageRoles: false,
  canManageDepartments: false,
  canViewAssets: true,
  canRequestAssets: true,
  canApproveL1Assets: false,
  canApproveL2Assets: false,
  canManageAssetPayments: false,
  canManageInventory: false,
};

export function RolesClient({
  roles,
  designations = [],
  departments = [],
  isSuperAdmin = false,
  canManageRoles = false,
}: RolesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleWithCount | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleWithCount | null>(null);

  const [formData, setFormData] = useState(defaultRoleForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Filter roles
  const filteredRoles = roles.filter((role) => {
    const q = searchQuery.toLowerCase();
    return (
      role.name.toLowerCase().includes(q) ||
      (role.description && role.description.toLowerCase().includes(q))
    );
  });

  const totalAssignedUsers = roles.reduce(
    (acc, r) => acc + (r._count?.users || 0),
    0
  );
  const systemRolesCount = roles.filter((r) => r.isSystem).length;
  const customRolesCount = roles.length - systemRolesCount;

  const openCreateModal = () => {
    setEditingRole(null);
    setFormData(defaultRoleForm);
    setFieldErrors({});
    setIsCreateModalOpen(true);
  };

  const openEditModal = (role: RoleWithCount) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || "",
      canViewEmployees: role.canViewEmployees,
      canCreateEmployees: role.canCreateEmployees,
      canEditEmployees: role.canEditEmployees,
      canDeleteEmployees: role.canDeleteEmployees,
      canViewBranches: role.canViewBranches,
      canCreateBranches: role.canCreateBranches,
      canEditBranches: role.canEditBranches,
      canDeleteBranches: role.canDeleteBranches,
      canViewAttendance: role.canViewAttendance,
      canExportAttendance: role.canExportAttendance,
      scopeAttendanceAll: role.scopeAttendanceAll,
      canViewLeaves: role.canViewLeaves,
      canApproveLeaves: role.canApproveLeaves,
      scopeLeavesAll: role.scopeLeavesAll,
      canViewOnDuty: role.canViewOnDuty,
      canApproveOnDuty: role.canApproveOnDuty,
      scopeOnDutyAll: role.scopeOnDutyAll,
      canViewReports: role.canViewReports,
      canExportReports: role.canExportReports,
      canManageRoles: role.canManageRoles,
      canManageDepartments: role.canManageDepartments,
      canViewAssets: role.canViewAssets ?? true,
      canRequestAssets: role.canRequestAssets ?? true,
      canApproveL1Assets: role.canApproveL1Assets ?? false,
      canApproveL2Assets: role.canApproveL2Assets ?? false,
      canManageAssetPayments: role.canManageAssetPayments ?? false,
      canManageInventory: role.canManageInventory ?? false,
    });
    setFieldErrors({});
    setIsCreateModalOpen(true);
  };

  const handleCheckboxChange = (field: keyof typeof defaultRoleForm) => {
    setFormData((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  // Preset quick selections
  const applyPreset = (preset: "all" | "readonly" | "clear") => {
    if (preset === "all") {
      setFormData((prev) => ({
        ...prev,
        canViewEmployees: true,
        canCreateEmployees: true,
        canEditEmployees: true,
        canDeleteEmployees: true,
        canViewBranches: true,
        canCreateBranches: true,
        canEditBranches: true,
        canDeleteBranches: true,
        canViewAttendance: true,
        canExportAttendance: true,
        scopeAttendanceAll: true,
        canViewLeaves: true,
        canApproveLeaves: true,
        scopeLeavesAll: true,
        canViewOnDuty: true,
        canApproveOnDuty: true,
        scopeOnDutyAll: true,
        canViewReports: true,
        canExportReports: true,
        canManageRoles: true,
        canManageDepartments: true,
        canViewAssets: true,
        canRequestAssets: true,
        canApproveL1Assets: true,
        canApproveL2Assets: true,
        canManageAssetPayments: true,
        canManageInventory: true,
      }));
    } else if (preset === "readonly") {
      setFormData((prev) => ({
        ...prev,
        canViewEmployees: true,
        canCreateEmployees: false,
        canEditEmployees: false,
        canDeleteEmployees: false,
        canViewBranches: true,
        canCreateBranches: false,
        canEditBranches: false,
        canDeleteBranches: false,
        canViewAttendance: true,
        canExportAttendance: true,
        scopeAttendanceAll: true,
        canViewLeaves: true,
        canApproveLeaves: false,
        scopeLeavesAll: false,
        canViewOnDuty: true,
        canApproveOnDuty: false,
        scopeOnDutyAll: false,
        canViewReports: true,
        canExportReports: true,
        canManageRoles: false,
        canManageDepartments: false,
        canViewAssets: true,
        canRequestAssets: false,
        canApproveL1Assets: false,
        canApproveL2Assets: false,
        canManageAssetPayments: false,
        canManageInventory: false,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        canViewEmployees: false,
        canCreateEmployees: false,
        canEditEmployees: false,
        canDeleteEmployees: false,
        canViewBranches: false,
        canCreateBranches: false,
        canEditBranches: false,
        canDeleteBranches: false,
        canViewAttendance: false,
        canExportAttendance: false,
        scopeAttendanceAll: false,
        canViewLeaves: false,
        canApproveLeaves: false,
        scopeLeavesAll: false,
        canViewOnDuty: false,
        canApproveOnDuty: false,
        scopeOnDutyAll: false,
        canViewReports: false,
        canExportReports: false,
        canManageRoles: false,
        canManageDepartments: false,
        canViewAssets: false,
        canRequestAssets: false,
        canApproveL1Assets: false,
        canApproveL2Assets: false,
        canManageAssetPayments: false,
        canManageInventory: false,
      }));
    }
  };

  const handleSaveRole = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    startTransition(async () => {
      let res;
      if (editingRole) {
        res = await updateRoleAction(editingRole.id, formData);
      } else {
        res = await createRoleAction(formData);
      }

      if (res.success) {
        setIsCreateModalOpen(false);
        toast.success(
          editingRole
            ? `Role "${formData.name}" successfully updated.`
            : `Role "${formData.name}" successfully created.`
        );
        router.refresh();
      } else {
        toast.error(res.error || "Failed to save role");
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      }
    });
  };

  const handleDeleteRole = () => {
    if (!deletingRole) return;

    startTransition(async () => {
      const res = await deleteRoleAction(deletingRole.id);
      if (res.success) {
        setDeletingRole(null);
        toast.success(`Role "${deletingRole.name}" deleted.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete role");
      }
    });
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-[#087443]/10 text-[#087443] rounded-lg">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
                Enterprise Roles & Access Control
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                Dynamic Role-Based Access Control (RBAC). Configure granular CRUD authorities across all HRMS modules.
              </p>
            </div>
          </div>
        </div>

        {canManageRoles && (
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#087443] hover:bg-[#065f37] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create New Role
          </button>
        )}
      </div>

      {/* Super Admin Executive Read-Only Notice */}
      {isSuperAdmin && (
        <div className="p-2.5 bg-neutral-100 border border-neutral-200 rounded-md text-xs text-neutral-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-neutral-600" />
            <span>
              <strong>Executive Read-Only View</strong>: Viewing all RBAC permission sets across the enterprise. Role definition and authorization levels are managed by Corporate HR.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold text-neutral-600 bg-white px-2 py-0.5 rounded border border-neutral-200">
            Read Only
          </span>
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Total Roles</span>
            <Shield className="w-4 h-4 text-neutral-400" />
          </div>
          <p className="text-2xl font-bold text-neutral-900 mt-2">{roles.length}</p>
          <p className="text-[11px] text-neutral-500 mt-1">Configured in organization</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Custom Roles</span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-neutral-900 mt-2">{customRolesCount}</p>
          <p className="text-[11px] text-emerald-600 font-medium mt-1">Fully dynamic & editable</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">System Protected</span>
            <Lock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-neutral-900 mt-2">{systemRolesCount}</p>
          <p className="text-[11px] text-neutral-500 mt-1">Root architecture safety</p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Assigned Personnel</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold text-neutral-900 mt-2">{totalAssignedUsers}</p>
          <p className="text-[11px] text-neutral-500 mt-1">Active users mapped to roles</p>
        </div>
      </div>

      {/* Department Designations Mapping & Direct Access Assignment */}
      {designations.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[#087443]" />
                Department Designations Access Status
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                Designations created in Departments map directly to these access roles and permissions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {designations.map((d) => {
              const matchedRole = roles.find(
                (r) => r.name.toLowerCase() === d.title.toLowerCase()
              );
              return (
                <div
                  key={d.id}
                  className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 ${
                    matchedRole
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                      : "bg-neutral-50 border-neutral-200 text-neutral-700"
                  }`}
                >
                  <div>
                    <span className="font-semibold">{d.title}</span>
                    {d.department && (
                      <span className="text-[10px] text-neutral-500 ml-1.5 font-normal">
                        ({d.department.name})
                      </span>
                    )}
                  </div>
                  {matchedRole ? (
                    <button
                      type="button"
                      onClick={() => openEditModal(matchedRole)}
                      className="text-[10px] font-semibold text-emerald-700 hover:underline"
                    >
                      ✓ Configured (Edit)
                    </button>
                  ) : canManageRoles ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRole(null);
                        setFormData({
                          ...defaultRoleForm,
                          name: d.title,
                          description: `Role & access permissions for ${d.title}${
                            d.department ? ` in ${d.department.name}` : ""
                          }`,
                        });
                        setFieldErrors({});
                        setIsCreateModalOpen(true);
                      }}
                      className="text-[10px] font-semibold text-[#087443] hover:underline"
                    >
                      + Assign Access
                    </button>
                  ) : (
                    <span className="text-[10px] text-neutral-400">Default Staff</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search roles by title or keyword..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-hidden focus:border-[#087443] focus:ring-1 focus:ring-[#087443] transition-colors"
          />
        </div>
        <div className="text-xs text-neutral-500 self-end sm:self-auto font-mono">
          Showing {filteredRoles.length} of {roles.length} roles
        </div>
      </div>

      {/* Roles Grid Table */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold text-neutral-600 uppercase tracking-wider">
                <th className="py-3.5 px-4">Role Title</th>
                <th className="py-3.5 px-4">Description</th>
                <th className="py-3.5 px-4 text-center">Assigned Users</th>
                <th className="py-3.5 px-4">Key Permission Matrix</th>
                {canManageRoles && <th className="py-3.5 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {filteredRoles.map((role) => (
                <tr
                  key={role.id}
                  className="hover:bg-neutral-50/80 transition-colors"
                >
                  <td className="py-4 px-4 align-top">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-neutral-900 text-sm">
                        {role.name}
                      </span>
                      {(() => {
                        const matchedDes = designations.find(
                          (d) => d.title.toLowerCase() === role.name.toLowerCase()
                        );
                        if (!matchedDes) return null;
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            <Building2 className="w-2.5 h-2.5" />
                            {matchedDes.department?.name || "General"}
                          </span>
                        );
                      })()}
                      {role.isSystem ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                          <Lock className="w-2.5 h-2.5" /> System
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Custom
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-4 px-4 align-top max-w-xs text-neutral-600">
                    {role.description || (
                      <span className="text-neutral-400 italic">No description</span>
                    )}
                  </td>

                  <td className="py-4 px-4 align-top text-center">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-neutral-100 text-neutral-700">
                      <Users className="w-3.5 h-3.5 text-neutral-500" />
                      {role._count?.users || 0}
                    </span>
                  </td>

                  <td className="py-4 px-4 align-top">
                    <div className="flex flex-wrap gap-1.5 max-w-lg">
                      {/* Employee module badges */}
                      {role.canViewEmployees && (
                        <span className="px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded text-[10px] font-medium border border-neutral-200">
                          Emp:{" "}
                          {[
                            role.canCreateEmployees && "C",
                            "R",
                            role.canEditEmployees && "U",
                            role.canDeleteEmployees && "D",
                          ]
                            .filter(Boolean)
                            .join("")}
                        </span>
                      )}

                      {/* Branches module badges */}
                      {role.canViewBranches && (
                        <span className="px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded text-[10px] font-medium border border-neutral-200">
                          Branch:{" "}
                          {[
                            role.canCreateBranches && "C",
                            "R",
                            role.canEditBranches && "U",
                            role.canDeleteBranches && "D",
                          ]
                            .filter(Boolean)
                            .join("")}
                        </span>
                      )}

                      {/* Attendance badge */}
                      {role.canViewAttendance && (
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium border border-blue-200">
                          Attendance: {role.scopeAttendanceAll ? "Global" : "Scoped"}
                        </span>
                      )}

                      {/* Leaves badge */}
                      {role.canViewLeaves && (
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-medium border border-indigo-200">
                          Leaves: {role.canApproveLeaves ? "Approve" : "View"} ({role.scopeLeavesAll ? "All" : "Scoped"})
                        </span>
                      )}

                      {/* Outdoor duty badge */}
                      {role.canViewOnDuty && (
                        <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium border border-purple-200">
                          OD: {role.canApproveOnDuty ? "Approve" : "View"}
                        </span>
                      )}

                      {/* Reports badge */}
                      {role.canViewReports && (
                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded text-[10px] font-medium border border-emerald-200">
                          Reports: {role.canExportReports ? "Export" : "View"}
                        </span>
                      )}

                      {/* IT Asset & Stock Management badge */}
                      {(role.canViewAssets || role.canManageInventory || role.canManageAssetPayments) && (
                        <span className="px-2 py-0.5 bg-cyan-50 text-cyan-800 rounded text-[10px] font-medium border border-cyan-200">
                          IT & Stock:{" "}
                          {[
                            role.canViewAssets && "Dash",
                            role.canRequestAssets && "Register",
                            role.canApproveL1Assets && "Assign",
                            role.canManageInventory && "Stock",
                            role.canApproveL2Assets && "Move",
                            role.canManageAssetPayments && "Reports",
                          ]
                            .filter(Boolean)
                            .join("/") || "View"}
                        </span>
                      )}

                      {/* Roles / Depts management */}
                      {role.canManageRoles && (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-800 rounded text-[10px] font-semibold border border-amber-200">
                          Manage Roles
                        </span>
                      )}
                      {role.canManageDepartments && (
                        <span className="px-2 py-0.5 bg-rose-50 text-rose-800 rounded text-[10px] font-semibold border border-rose-200">
                          Manage Depts
                        </span>
                      )}
                    </div>
                  </td>

                  {canManageRoles && (
                    <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditModal(role)}
                          className="p-1.5 text-neutral-600 hover:text-[#087443] hover:bg-[#087443]/10 rounded-md transition-colors"
                          title="Configure Role Permissions"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        {!role.isSystem && (
                          <button
                            onClick={() => setDeletingRole(role)}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="Delete Role"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}

              {filteredRoles.length === 0 && (
                <tr>
                  <td colSpan={canManageRoles ? 5 : 4} className="py-12 text-center text-neutral-500">
                    <Shield className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                    <p className="font-semibold text-neutral-700">No matching roles found</p>
                    <p className="text-xs mt-1">Try refining your search keyword</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Role Modal with Granular Permission Matrix */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : "Create New Role"}
        description="Configure dynamic module authority and granular CRUD capabilities."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveRole} className="space-y-6">
          {/* Quick Select from Configured Department Designations */}
          {designations.length > 0 && !editingRole && (
            <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-lg p-3 space-y-1.5">
              <label className="block text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
                Configure Access for a Department Designation
              </label>
              <select
                value={designations.some(d => d.title.toLowerCase() === formData.name.toLowerCase()) ? formData.name : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const existingRole = roles.find(r => r.name.toLowerCase() === val.toLowerCase());
                  if (existingRole) {
                    openEditModal(existingRole);
                  } else {
                    const des = designations.find(d => d.title === val);
                    const deptName = des?.department?.name ? ` in ${des.department.name}` : "";
                    setFormData((prev) => ({
                      ...prev,
                      name: val,
                      description: `Role & access permissions for ${val}${deptName}`,
                    }));
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-md text-neutral-900 font-medium focus:ring-1 focus:ring-emerald-700"
              >
                <option value="">-- Choose from Configured Designations (or enter custom title below) --</option>
                {departments.map((dept) => {
                  const deptDes = designations.filter((d) => d.departmentId === dept.id);
                  if (deptDes.length === 0) return null;
                  return (
                    <optgroup key={dept.id} label={`${dept.name} (${dept.code})`}>
                      {deptDes.map((d) => {
                        const isConfigured = roles.some(r => r.name.toLowerCase() === d.title.toLowerCase());
                        return (
                          <option key={d.id} value={d.title}>
                            {d.title} {isConfigured ? "✓ (Configured)" : "• (New Role)"}
                          </option>
                        );
                      })}
                    </optgroup>
                  );
                })}
                {designations.filter((d) => !d.departmentId).length > 0 && (
                  <optgroup label="Branch & General Designations">
                    {designations.filter((d) => !d.departmentId).map((d) => {
                      const isConfigured = roles.some(r => r.name.toLowerCase() === d.title.toLowerCase());
                      return (
                        <option key={d.id} value={d.title}>
                          {d.title} {isConfigured ? "✓ (Configured)" : "• (New Role)"}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>
            </div>
          )}

          {/* Basic Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Role Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g. HR Admin, Department Head, Auditor"
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#087443] focus:ring-1 focus:ring-[#087443]"
              />
              {fieldErrors.name && (
                <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Description / Purpose
              </label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Brief explanation of this role's scope"
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#087443] focus:ring-1 focus:ring-[#087443]"
              />
            </div>
          </div>

          {/* Quick Presets */}
          <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-neutral-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#087443]" /> Quick Presets:
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => applyPreset("all")}
                className="px-2.5 py-1 text-[11px] bg-white border border-neutral-300 rounded hover:bg-neutral-100 font-medium text-neutral-700"
              >
                Full Access (All)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("readonly")}
                className="px-2.5 py-1 text-[11px] bg-white border border-neutral-300 rounded hover:bg-neutral-100 font-medium text-neutral-700"
              >
                Auditor (Read Only)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("clear")}
                className="px-2.5 py-1 text-[11px] bg-white border border-neutral-300 rounded hover:bg-neutral-100 font-medium text-neutral-700"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Granular CRUD Permission Matrix */}
          <div className="border border-neutral-200 rounded-lg overflow-hidden divide-y divide-neutral-200">
            {/* Header */}
            <div className="bg-neutral-100 px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-800 uppercase tracking-wide">
                Module Permission Matrix
              </span>
              <span className="text-[11px] text-neutral-500">
                Grant or restrict specific CRUD functions
              </span>
            </div>

            {/* 1. Employee Directory Module */}
            <div className="p-4 bg-white space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-neutral-900">
                    Employee Directory
                  </h4>
                  <p className="text-[11px] text-neutral-500">
                    Manage personnel records, onboarding, profile updates, and active statuses.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewEmployees}
                    onChange={() => handleCheckboxChange("canViewEmployees")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Read / View</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canCreateEmployees}
                    onChange={() => handleCheckboxChange("canCreateEmployees")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Create / Onboard</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canEditEmployees}
                    onChange={() => handleCheckboxChange("canEditEmployees")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Update / Edit</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canDeleteEmployees}
                    onChange={() => handleCheckboxChange("canDeleteEmployees")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="text-rose-700 font-medium">Delete Records</span>
                </label>
              </div>
            </div>

            {/* 2. Branch & Geofence Module */}
            <div className="p-4 bg-neutral-50/50 space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900">
                  Branches & Geofences
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Physical field branches, GPS coordinates, and biometric geofence boundary radii.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewBranches}
                    onChange={() => handleCheckboxChange("canViewBranches")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Read / View</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canCreateBranches}
                    onChange={() => handleCheckboxChange("canCreateBranches")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Create Branch</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canEditBranches}
                    onChange={() => handleCheckboxChange("canEditBranches")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Update Branch</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canDeleteBranches}
                    onChange={() => handleCheckboxChange("canDeleteBranches")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span className="text-rose-700 font-medium">Delete Branch</span>
                </label>
              </div>
            </div>

            {/* 3. Attendance & Biometric Audit */}
            <div className="p-4 bg-white space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900">
                  Attendance & Biometric Audit
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Daily punch logs, reverse-geocoded physical addresses, selfie audits, and CSV export.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewAttendance}
                    onChange={() => handleCheckboxChange("canViewAttendance")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>View Attendance</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canExportAttendance}
                    onChange={() => handleCheckboxChange("canExportAttendance")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Export Attendance CSV</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.scopeAttendanceAll}
                    onChange={() => handleCheckboxChange("scopeAttendanceAll")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Company-wide Scope (All Branches & Depts)</span>
                </label>
              </div>
            </div>

            {/* 4. Leaves & Approvals */}
            <div className="p-4 bg-neutral-50/50 space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900">
                  Leaves & Time Off
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Leave requests, balance deductions, and decision workflows.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewLeaves}
                    onChange={() => handleCheckboxChange("canViewLeaves")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>View Leave Requests</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canApproveLeaves}
                    onChange={() => handleCheckboxChange("canApproveLeaves")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Approve / Reject Leaves</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.scopeLeavesAll}
                    onChange={() => handleCheckboxChange("scopeLeavesAll")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Company-wide Scope (All Staff)</span>
                </label>
              </div>
            </div>

            {/* 5. Outdoor Duty (OD) */}
            <div className="p-4 bg-white space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900">
                  Outdoor Duty (OD)
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Field visit permissions and external duty approval workflows.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewOnDuty}
                    onChange={() => handleCheckboxChange("canViewOnDuty")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>View OD Applications</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canApproveOnDuty}
                    onChange={() => handleCheckboxChange("canApproveOnDuty")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Approve / Reject OD</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.scopeOnDutyAll}
                    onChange={() => handleCheckboxChange("scopeOnDutyAll")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Company-wide Scope (All ODs)</span>
                </label>
              </div>
            </div>

            {/* 6. Reports & Payroll Analytics */}
            <div className="p-4 bg-neutral-50/50 space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900">
                  Payroll Reports & Analytics
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Aggregated payroll hours, overtime metrics, and Excel/CSV data exports.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canViewReports}
                    onChange={() => handleCheckboxChange("canViewReports")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>View Analytics & Summaries</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canExportReports}
                    onChange={() => handleCheckboxChange("canExportReports")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Export Payroll CSV / Excel</span>
                </label>
              </div>
            </div>

            {/* 7. Corporate Governance */}
            <div className="p-4 bg-white space-y-2">
              <div>
                <h4 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  Corporate Governance & Master Config
                </h4>
                <p className="text-[11px] text-neutral-500">
                  High-privilege authority to configure roles, permissions, and corporate departments.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canManageRoles}
                    onChange={() => handleCheckboxChange("canManageRoles")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Manage Roles & Permissions</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.canManageDepartments}
                    onChange={() => handleCheckboxChange("canManageDepartments")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443]"
                  />
                  <span>Manage Corporate Departments</span>
                </label>
              </div>
            </div>

            {/* 8. IT Asset & Stock Management */}
            <div className="p-4 bg-cyan-50/40 border border-cyan-200 rounded-lg space-y-3">
              <div>
                <h4 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-cyan-700" />
                  IT Asset & Stock Management
                </h4>
                <p className="text-[11px] text-neutral-500">
                  Granular access control across the 4 core modules: Dashboard, Hardware Register, Stock Inventory, and Reports & Audit.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canViewAssets}
                    onChange={() => handleCheckboxChange("canViewAssets")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">1. View Dashboard & Assets</span>
                    <span className="text-[10px] text-neutral-500 block">Access to Command Center & Hardware Register</span>
                  </div>
                </label>

                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canRequestAssets}
                    onChange={() => handleCheckboxChange("canRequestAssets")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">2. Register & Manage Assets</span>
                    <span className="text-[10px] text-neutral-500 block">+ New Asset, edit details, and maintenance</span>
                  </div>
                </label>

                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canApproveL1Assets}
                    onChange={() => handleCheckboxChange("canApproveL1Assets")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">3. Asset Allocation & Returns</span>
                    <span className="text-[10px] text-neutral-500 block">Assign assets to staff, handle handovers & returns</span>
                  </div>
                </label>

                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canManageInventory}
                    onChange={() => handleCheckboxChange("canManageInventory")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">4. Stock Inventory & Inwarding</span>
                    <span className="text-[10px] text-neutral-500 block">+ Add Stock Item, Receive Stock vouchers</span>
                  </div>
                </label>

                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canApproveL2Assets}
                    onChange={() => handleCheckboxChange("canApproveL2Assets")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">5. Stock Issue & Movements</span>
                    <span className="text-[10px] text-neutral-500 block">Issue consumables to staff, internal transfers</span>
                  </div>
                </label>

                <label className="flex items-start gap-2 text-xs text-neutral-700 cursor-pointer p-2 rounded-md hover:bg-white/80 transition-colors border border-transparent hover:border-cyan-200">
                  <input
                    type="checkbox"
                    checked={formData.canManageAssetPayments}
                    onChange={() => handleCheckboxChange("canManageAssetPayments")}
                    className="rounded border-neutral-300 text-[#087443] focus:ring-[#087443] mt-0.5"
                  />
                  <div>
                    <span className="font-semibold text-neutral-900 block">6. Reports & Audit Governance</span>
                    <span className="text-[10px] text-neutral-500 block">Run 16 standard reports & view audit logs</span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#087443] hover:bg-[#065f37] rounded-lg shadow-sm transition-all disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingRole ? "Save Changes" : "Create Role"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        title="Confirm Role Deletion"
        description="This action cannot be undone."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-neutral-600">
            Are you sure you want to delete the role{" "}
            <strong className="text-neutral-900 font-semibold">
              "{deletingRole?.name}"
            </strong>
            ?
          </p>

          {deletingRole && deletingRole._count?.users > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                This role is assigned to {deletingRole._count.users} employee(s).
                You must reassign them to another role before deleting.
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setDeletingRole(null)}
              className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeleteRole}
              disabled={isPending || (deletingRole ? deletingRole._count?.users > 0 : false)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-all disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Delete Role
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
