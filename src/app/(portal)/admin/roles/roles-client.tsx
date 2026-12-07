"use client";

import React, { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Shield,
  Plus,
  Search,
  Users,
  Edit2,
  Trash2,
  Lock,
  Layers,
  Sparkles,
  Info,
  Eye,
  Building2,
  Globe,
  Briefcase,
  Calendar,
  AlertCircle,
  Filter,
  CheckCircle2,
  UserCheck,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import {
  RoleWithCount,
  DesignationRoleOption,
  DepartmentRoleOption,
  BranchRoleOption,
  PERMISSION_MODULES,
  getModuleAccessLevel,
} from "./types";
const RoleWizardModal = dynamic(
  () => import("./role-wizard/role-wizard-modal").then((m) => m.RoleWizardModal),
  { ssr: false }
);
const RoleViewModal = dynamic(
  () => import("./role-view-modal").then((m) => m.RoleViewModal),
  { ssr: false }
);
const RoleDeactivateModal = dynamic(
  () => import("./role-deactivate-modal").then((m) => m.RoleDeactivateModal),
  { ssr: false }
);
import { deleteRoleAction } from "@/actions/roles";

interface RolesClientProps {
  roles: RoleWithCount[];
  designations?: DesignationRoleOption[];
  departments?: DepartmentRoleOption[];
  branches?: BranchRoleOption[];
  isSuperAdmin?: boolean;
  canManageRoles?: boolean;
}

export function RolesClient({
  roles,
  designations = [],
  departments = [],
  branches = [],
  isSuperAdmin = false,
  canManageRoles = false,
}: RolesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "CUSTOM" | "SYSTEM" | "GLOBAL" | "ASSIGNED">("ALL");

  // Wizard modal state (for Create & Edit)
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleWithCount | null>(null);

  // Inspection & Deactivation modal states
  const [viewingRole, setViewingRole] = useState<RoleWithCount | null>(null);
  const [deactivatingRole, setDeactivatingRole] = useState<RoleWithCount | null>(null);

  // Filtered roles computation
  const filteredRoles = roles.filter((role) => {
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      role.name.toLowerCase().includes(q) ||
      (role.description && role.description.toLowerCase().includes(q));

    if (!matchesQuery) return false;

    const isGlobal =
      role.scopeAttendanceAll || role.scopeLeavesAll || role.scopeOnDutyAll;

    if (scopeFilter === "CUSTOM") return !role.isSystem;
    if (scopeFilter === "SYSTEM") return role.isSystem;
    if (scopeFilter === "GLOBAL") return isGlobal;
    if (scopeFilter === "ASSIGNED") return !isGlobal;

    return true;
  });

  // KPI calculations
  const totalAssignedUsers = roles.reduce(
    (acc, r) => acc + (r._count?.users || 0),
    0
  );
  const systemRolesCount = roles.filter((r) => r.isSystem).length;
  const customRolesCount = roles.length - systemRolesCount;

  // Launch Create Role Wizard
  const handleOpenCreateWizard = () => {
    setEditingRole(null);
    setIsWizardOpen(true);
  };

  // Launch Edit Role Wizard
  const handleOpenEditWizard = (role: RoleWithCount) => {
    setEditingRole(role);
    setIsWizardOpen(true);
  };

  // Handle Role Deactivation / Deletion execution
  const handleConfirmDeactivate = () => {
    if (!deactivatingRole) return;

    startTransition(async () => {
      const res = await deleteRoleAction(deactivatingRole.id);
      if (res.success) {
        setDeactivatingRole(null);
        toast.success(`Role "${deactivatingRole.name}" successfully deactivated.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to deactivate role");
      }
    });
  };

  // Format date helper
  const formatDate = (dateStr?: string | Date) => {
    if (!dateStr) return "Standard Policy";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "Standard Policy";
    }
  };

  return (
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 1. Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#E8F4ED] text-[#006837] rounded-xl border border-emerald-200">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
                Roles & Access Control
              </h1>
              <p className="text-xs text-neutral-500 mt-0.5">
                Define application roles and control what users can access and manage.
              </p>
            </div>
          </div>

          {canManageRoles && (
            <button
              type="button"
              onClick={handleOpenCreateWizard}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold rounded-lg shadow-sm transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create New Role
            </button>
          )}
        </div>



        {/* KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">Total Configured Roles</span>
              <Shield className="w-4 h-4 text-neutral-400" />
            </div>
            <p className="text-2xl font-bold text-neutral-900 mt-2">{roles.length}</p>
            <p className="text-[11px] text-neutral-500 mt-1">Configured in organization</p>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">Custom Dynamic Roles</span>
              <Sparkles className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-[#006837] mt-2">{customRolesCount}</p>
            <p className="text-[11px] text-emerald-600 font-medium mt-1">Editable & configurable</p>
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

        {/* 3. Search & Filter Bar */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto flex-1">
            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roles by title, keyword, or module..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-200 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837] transition-colors"
              />
            </div>

            {/* Scope Filter Tabs */}
            <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg text-xs w-full sm:w-auto overflow-x-auto">
              <button
                type="button"
                onClick={() => setScopeFilter("ALL")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${scopeFilter === "ALL"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
                  }`}
              >
                All ({roles.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("CUSTOM")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${scopeFilter === "CUSTOM"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
                  }`}
              >
                Custom ({customRolesCount})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("SYSTEM")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${scopeFilter === "SYSTEM"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
                  }`}
              >
                System ({systemRolesCount})
              </button>
              <button
                type="button"
                onClick={() => setScopeFilter("GLOBAL")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${scopeFilter === "GLOBAL"
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
                  }`}
              >
                Company-Wide
              </button>
            </div>
          </div>

          <div className="text-xs text-neutral-500 font-mono self-end md:self-auto shrink-0">
            Showing {filteredRoles.length} of {roles.length} roles
          </div>
        </div>

        {/* 4. Roles Table */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-semibold text-neutral-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Role Name</th>
                  <th className="py-3.5 px-4 text-center">Assigned Users</th>
                  <th className="py-3.5 px-4">Access Scope</th>
                  <th className="py-3.5 px-4">Enabled Modules</th>
                  <th className="py-3.5 px-4">Last Updated</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {filteredRoles.map((role) => {
                  const isCompanyWide =
                    role.scopeAttendanceAll ||
                    role.scopeLeavesAll ||
                    role.scopeOnDutyAll;

                  // Match with designation if title aligns
                  const matchedDes = designations.find(
                    (d) => d.title.toLowerCase() === role.name.toLowerCase()
                  );

                  return (
                    <tr
                      key={role.id}
                      className="hover:bg-neutral-50/70 transition-colors"
                    >
                      {/* 1. Role Name & Badges */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-neutral-900 text-sm">
                              {role.name}
                            </span>
                            {role.isSystem ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                <Lock className="w-2.5 h-2.5" /> System
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                Custom
                              </span>
                            )}
                            {matchedDes && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                <Briefcase className="w-2.5 h-2.5" />
                                {matchedDes.department?.name || "General"}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-neutral-500 line-clamp-1 max-w-xs">
                            {role.description || (
                              <span className="text-neutral-400 italic">No description</span>
                            )}
                          </p>
                        </div>
                      </td>

                      {/* 2. Assigned Users Count */}
                      <td className="py-4 px-4 align-top text-center">
                        <button
                          type="button"
                          onClick={() => setViewingRole(role)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-neutral-100 hover:bg-neutral-200/80 text-neutral-700 transition-colors cursor-pointer"
                          title="Click to view assigned personnel"
                        >
                          <Users className="w-3.5 h-3.5 text-neutral-500" />
                          {role._count?.users || 0}
                        </button>
                      </td>

                      {/* 3. Access Scope */}
                      <td className="py-4 px-4 align-top">
                        {isCompanyWide ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <Globe className="w-3 h-3 text-amber-600" />
                            Company-Wide (Global)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                            <Building2 className="w-3 h-3 text-blue-600" />
                            Assigned Scope
                          </span>
                        )}
                      </td>

                      {/* 4. Enabled Modules */}
                      <td className="py-4 px-4 align-top">
                        <div className="flex flex-wrap gap-1 max-w-md">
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

                          {role.canViewAttendance && (
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium border border-blue-200">
                              Attendance{role.canExportAttendance && " (Exp)"}
                            </span>
                          )}

                          {role.canViewLeaves && (
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-medium border border-indigo-200">
                              Leaves{role.canApproveLeaves && " (Approve)"}
                            </span>
                          )}
                          {(role.canManageLeavePolicies ||
                            (role.isSystem && role.name === "Super Admin")) && (
                              <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-medium border border-indigo-200">
                                Leave Policies
                              </span>
                            )}

                          {role.canViewOnDuty && (
                            <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium border border-purple-200">
                              OD{role.canApproveOnDuty && " (Approve)"}
                            </span>
                          )}

                          {role.canViewReports && (
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded text-[10px] font-medium border border-emerald-200">
                              Reports{role.canExportReports && " (Exp)"}
                            </span>
                          )}

                          {(role.canViewAssets || role.canManageInventory) && (
                            <span className="px-2 py-0.5 bg-cyan-50 text-cyan-800 rounded text-[10px] font-medium border border-cyan-200">
                              IT & Stock
                            </span>
                          )}

                          {role.canManageRoles && (
                            <span className="px-2 py-0.5 bg-rose-50 text-rose-800 rounded text-[10px] font-bold border border-rose-200">
                              Admin Roles
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 5. Last Updated */}
                      <td className="py-4 px-4 align-top text-neutral-500 text-[11px] whitespace-nowrap">
                        {formatDate(role.updatedAt || role.createdAt)}
                      </td>

                      {/* 6. Actions */}
                      <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* View Action */}
                          <button
                            type="button"
                            onClick={() => setViewingRole(role)}
                            className="p-1.5 text-neutral-600 hover:text-[#006837] hover:bg-[#E8F4ED] rounded-md transition-colors cursor-pointer"
                            title="View Role Details & Permissions"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit Action */}
                          {canManageRoles && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditWizard(role)}
                              className="p-1.5 text-neutral-600 hover:text-[#006837] hover:bg-[#E8F4ED] rounded-md transition-colors cursor-pointer"
                              title="Edit Role in 3-Step Wizard"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Deactivate Action (Not available for Super Admin or System Roles) */}
                          {canManageRoles && !role.isSystem && role.name.toLowerCase() !== "super admin" && (
                            <button
                              type="button"
                              onClick={() => setDeactivatingRole(role)}
                              className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Deactivate Role"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {/* Helpful Empty State (Using real database info only, no fabricated records) */}
                {filteredRoles.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-neutral-500">
                      <Shield className="w-10 h-10 mx-auto text-neutral-300 mb-2.5" />
                      <h3 className="font-bold text-neutral-800 text-sm">
                        {searchQuery
                          ? `No roles matching "${searchQuery}"`
                          : "No roles configured in the system"}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                        {searchQuery
                          ? "Try clearing your search query or adjusting the scope filter."
                          : "Get started by defining your first application role and permission structure."}
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-2">
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery("");
                              setScopeFilter("ALL");
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors"
                          >
                            Clear Filters
                          </button>
                        )}
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={handleOpenCreateWizard}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-lg shadow-sm transition-all"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            + Create New Role
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Guided 3-Step Role Wizard Modal */}
        <RoleWizardModal
          isOpen={isWizardOpen}
          onClose={() => setIsWizardOpen(false)}
          initialRole={editingRole}
          designations={designations}
          departments={departments}
          branches={branches}
          isSuperAdmin={isSuperAdmin}
          onSuccess={() => {
            setIsWizardOpen(false);
            router.refresh();
          }}
        />

        {/* Inspection View Role Modal */}
        <RoleViewModal
          role={viewingRole}
          onClose={() => setViewingRole(null)}
          onEdit={(r) => {
            setViewingRole(null);
            handleOpenEditWizard(r);
          }}
          canManageRoles={canManageRoles}
          designations={designations}
        />

        {/* Safe Role Deactivation Modal */}
        <RoleDeactivateModal
          role={deactivatingRole}
          onClose={() => setDeactivatingRole(null)}
          onConfirm={handleConfirmDeactivate}
          isPending={isPending}
        />
      </div>
      );
}
