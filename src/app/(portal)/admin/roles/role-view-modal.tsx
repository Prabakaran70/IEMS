"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Shield,
  Lock,
  Users,
  Building2,
  Globe,
  Calendar,
  Clock,
  Laptop,
  BarChart3,
  Compass,
  Check,
  X,
  Edit2,
  Loader2,
  UserCheck,
} from "lucide-react";
import {
  RoleWithCount,
  PERMISSION_MODULES,
  getModuleAccessLevel,
  DesignationRoleOption,
} from "./types";
import { getRoleUsersAction } from "@/actions/roles";

interface RoleViewModalProps {
  role: RoleWithCount | null;
  onClose: () => void;
  onEdit?: (role: RoleWithCount) => void;
  canManageRoles?: boolean;
  designations?: DesignationRoleOption[];
}

interface AssignedUser {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  phone: string | null;
  designation?: { title: string } | null;
  branch?: { name: string; code: string } | null;
  department?: { name: string; code: string } | null;
}

export function RoleViewModal({
  role,
  onClose,
  onEdit,
  canManageRoles = false,
  designations = [],
}: RoleViewModalProps) {
  const [assignedUsers, setAssignedUsers] = useState<AssignedUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [activeTab, setActiveTab] = useState<"PERMISSIONS" | "USERS">("PERMISSIONS");

  useEffect(() => {
    if (!role) return;

    // Load actual assigned users for this role
    setIsLoadingUsers(true);
    getRoleUsersAction(role.id)
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setAssignedUsers(res.data as AssignedUser[]);
        }
      })
      .finally(() => setIsLoadingUsers(false));
  }, [role]);

  if (!role) return null;

  const matchedDes = designations.find(
    (d) => d.title.toLowerCase() === role.name.toLowerCase()
  );

  const isCompanyWide =
    role.scopeAttendanceAll || role.scopeLeavesAll || role.scopeOnDutyAll;

  // Convert RoleWithCount to RoleFormData-compatible shape for helper
  const roleFormDataShape = {
    ...role,
    canManageLeavePolicies:
      (role.isSystem && role.name === "Super Admin") ||
      role.canManageLeavePolicies,
    description: role.description || "",
    accessScope: isCompanyWide ? ("COMPANY_WIDE" as const) : ("ASSIGNED" as const),
    designationId: matchedDes?.id || "",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-900/50 backdrop-blur-2xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        className="relative w-full max-w-3xl bg-white border border-neutral-200 rounded-2xl shadow-xl overflow-hidden z-10 flex flex-col max-h-[92dvh] sm:max-h-[90vh] animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
              <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 bg-white flex items-start sm:items-center justify-between gap-2 shrink-0">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="p-2 bg-[#E8F4ED] text-[#006837] rounded-lg shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-neutral-900">
                            {role.name}
                          </h3>
                          {role.isSystem ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                              <Lock className="w-2.5 h-2.5" /> System Role
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Custom Role
                            </span>
                          )}
                          {isCompanyWide ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              <Globe className="w-2.5 h-2.5" /> Company-Wide Scope
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              <Building2 className="w-2.5 h-2.5" /> Assigned Scope
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-neutral-500 mt-0.5">
                          {role.description || "No description provided for this role."}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      className="text-neutral-400 hover:text-neutral-800 p-2 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
                      aria-label="Close dialog"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

        {/* Navigation Tabs: Permissions vs Assigned Users */}
        <div className="px-4 sm:px-6 border-b border-neutral-200 flex items-center gap-4 bg-neutral-50/70 text-xs shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("PERMISSIONS")}
            className={`py-3 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === "PERMISSIONS"
                ? "border-[#006837] text-[#006837]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Granted Permissions Matrix
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("USERS")}
            className={`py-3 font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === "USERS"
                ? "border-[#006837] text-[#006837]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
                      <Users className="w-3.5 h-3.5" />
                      Assigned Users ({role._count.users})
                    </button>
                  </div>

                  {/* Body Content */}
                    <div className="p-4 sm:p-6 overflow-y-auto flex-1">
                      {activeTab === "PERMISSIONS" ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {PERMISSION_MODULES.map((module) => {
                              const level = getModuleAccessLevel(module, roleFormDataShape);
                              const activePerms = module.permissions.filter(
                                (p) => roleFormDataShape[p.key as keyof RoleWithCount]
                              );

                              return (
                                <div
                                  key={module.id}
                                  className="border border-neutral-200 rounded-xl p-3.5 bg-white space-y-2"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-xs text-neutral-900">
                                      {module.name}
                                    </span>
                                    <span
                                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${level === "NO_ACCESS"
                                          ? "bg-neutral-100 text-neutral-500"
                                          : level === "VIEW_ONLY"
                                            ? "bg-blue-50 text-blue-700"
                                            : level === "MANAGE"
                                              ? "bg-emerald-50 text-[#006837]"
                                              : level === "APPROVE"
                                                ? "bg-purple-50 text-purple-700"
                                                : "bg-amber-50 text-amber-800"
                                        }`}
                                    >
                                      {level.replace("_", " ")}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {activePerms.length > 0 ? (
                                      activePerms.map((p) => (
                                        <span
                                          key={p.key}
                                          className={`text-[10px] px-2 py-0.5 rounded font-medium flex items-center gap-1 ${p.isSensitive
                                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                                              : "bg-neutral-100 text-neutral-700 border border-neutral-200"
                                            }`}
                                        >
                                          <Check className="w-2.5 h-2.5 text-[#006837]" />
                                          {p.label}
                                        </span>
                                      ))
                                    ) : (
                                      <span className="text-[11px] text-neutral-400 italic">
                                        No permissions granted
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {isLoadingUsers ? (
                            <div className="py-12 text-center text-neutral-400 flex flex-col items-center justify-center gap-2">
                              <Loader2 className="w-5 h-5 animate-spin text-[#006837]" />
                              <span className="text-xs">Loading assigned personnel...</span>
                            </div>
                          ) : assignedUsers.length > 0 ? (
                            <div className="border border-neutral-200 rounded-xl overflow-hidden divide-y divide-neutral-200 text-xs">
                              {assignedUsers.map((u) => (
                                <div
                                  key={u.id}
                                  className="p-3 hover:bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-8 h-8 rounded-full bg-[#E8F4ED] text-[#006837] flex items-center justify-center font-bold text-xs shrink-0">
                                        {u.name.charAt(0).toUpperCase()}
                                      </div>
                                          <div className="min-w-0">
                                            <div className="font-semibold text-neutral-900 flex flex-wrap items-center gap-2">
                                              {u.name}
                                              <span className="text-[10px] text-neutral-400 font-mono">
                                                ({u.employeeId})
                                              </span>
                                            </div>
                                              <div className="text-[11px] text-neutral-500 truncate">
                                                {u.email}
                                              </div>
                                            </div>
                                          </div>

                                            <div className="sm:text-right text-[11px] text-neutral-500 space-y-0.5 pl-11 sm:pl-0">
                                              <span className="font-medium text-neutral-700 block">
                                                {u.designation?.title || "Staff"}
                                              </span>
                                              <span>
                                                {u.branch?.name || "HQ"}{" "}
                                                {u.department && `• ${u.department.name}`}
                                              </span>
                                            </div>
                                          </div>
                  ))}
                                        </div>
                                        ) : (
                                        <div className="py-12 text-center text-neutral-400 space-y-1">
                                          <Users className="w-8 h-8 mx-auto text-neutral-300" />
                                          <p className="text-xs font-semibold text-neutral-600">
                                            No active employees assigned to this role
                                          </p>
                                          <p className="text-[11px] text-neutral-400">
                                            {role.isSystem
                                              ? "This is a root architecture protected system role."
                                              : "You can safely modify or deactivate this role without affecting active users."}
                                          </p>
                                        </div>
              )}
                                      </div>
          )}
                                    </div>

                                    {/* Footer */}
                                      <div className="px-4 sm:px-6 py-4 border-t border-neutral-200 bg-neutral-50/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={onClose}
                                          className="px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-200/80 rounded-lg transition-colors"
                                        >
                                          Close
                                        </button>

                                        {canManageRoles && onEdit && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onClose();
                                              onEdit(role);
                                            }}
                                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-lg shadow-sm transition-all"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                            Edit Role in Wizard
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  );
}
