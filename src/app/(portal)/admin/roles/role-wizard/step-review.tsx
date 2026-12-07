"use client";

import React, { useState } from "react";
import {
  Shield,
  Briefcase,
  Building2,
  Globe,
  AlertTriangle,
  CheckCircle2,
  Edit2,
  Lock,
  Layers,
  FileSpreadsheet,
  Check,
  X,
  Laptop,
} from "lucide-react";
import {
  RoleFormData,
  DesignationRoleOption,
  DepartmentRoleOption,
  BranchRoleOption,
  PERMISSION_MODULES,
  getModuleAccessLevel,
  computePermissionStats,
} from "../types";

interface StepReviewProps {
  formData: RoleFormData;
  designations?: DesignationRoleOption[];
  departments?: DepartmentRoleOption[];
  branches?: BranchRoleOption[];
  isEditing?: boolean;
  onEditDetails: () => void;
  onEditPermissions: () => void;
  hasAcknowledgedRisk: boolean;
  setHasAcknowledgedRisk: (val: boolean) => void;
}

export function StepReview({
  formData,
  designations = [],
  departments = [],
  branches = [],
  isEditing = false,
  onEditDetails,
  onEditPermissions,
  hasAcknowledgedRisk,
  setHasAcknowledgedRisk,
}: StepReviewProps) {
  const selectedDesignation = designations.find(
    (d) => d.id === formData.designationId
  );

  const stats = computePermissionStats(formData);

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="border-b border-neutral-200 pb-4">
        <h2 className="text-base font-bold text-neutral-900">
          Step 3: Review & Final Confirmation
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Review the complete role configuration and security footprint before saving.
        </p>
      </div>

      {/* Role Identity & Scope Summary Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#006837]" />
            <h3 className="text-xs font-bold text-neutral-900">
              Role Identity & Operational Scope
            </h3>
          </div>
          <button
            type="button"
            onClick={onEditDetails}
            className="text-xs font-semibold text-[#006837] hover:underline flex items-center gap-1"
          >
            <Edit2 className="w-3 h-3" /> Edit Details
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3 bg-neutral-50 rounded-lg space-y-1">
            <span className="text-[11px] text-neutral-500 font-medium">Role Name</span>
            <p className="font-bold text-neutral-900 text-sm">{formData.name}</p>
          </div>

          <div className="p-3 bg-neutral-50 rounded-lg space-y-1">
            <span className="text-[11px] text-neutral-500 font-medium">Associated Job Designation</span>
            <p className="font-semibold text-neutral-800">
              {selectedDesignation ? selectedDesignation.title : "None (Independent)"}
            </p>
            {selectedDesignation?.department && (
              <span className="text-[10px] text-neutral-500 block">
                Dept: {selectedDesignation.department.name}
              </span>
            )}
          </div>

          <div className="p-3 bg-neutral-50 rounded-lg space-y-1">
            <span className="text-[11px] text-neutral-500 font-medium">Access Scope</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {formData.accessScope === "COMPANY_WIDE" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                  <Globe className="w-3 h-3" /> Company-Wide
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-[#006837]">
                  <Building2 className="w-3 h-3" /> Assigned Branches/Depts
                </span>
              )}
            </div>
            <span className="text-[10px] text-neutral-500 block">
              {formData.accessScope === "COMPANY_WIDE"
                ? "Global organizational authority"
                : "Constrained to user assigned units"}
            </span>
          </div>

          <div className="p-3 bg-neutral-50 rounded-lg space-y-1">
            <span className="text-[11px] text-neutral-500 font-medium">Description</span>
            <p className="text-neutral-700 line-clamp-2">
              {formData.description || (
                <span className="text-neutral-400 italic">No description provided</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Permission Metrics KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Active Modules
          </span>
          <p className="text-xl font-bold text-neutral-900 mt-1">
            {stats.enabledModulesCount}{" "}
            <span className="text-xs font-normal text-neutral-400">
              / {stats.totalModulesCount}
            </span>
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Total Permissions
          </span>
          <p className="text-xl font-bold text-[#006837] mt-1">
            {stats.enabledPermissionsCount}{" "}
            <span className="text-xs font-normal text-neutral-400">
              / {stats.totalPermissionsCount}
            </span>
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Manage Access
          </span>
          <p className="text-xl font-bold text-neutral-900 mt-1">
            {stats.manageModulesCount}
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Approval Rights
          </span>
          <p className="text-xl font-bold text-purple-700 mt-1">
            {stats.approveModulesCount}
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Export Authorities
          </span>
          <p className="text-xl font-bold text-amber-700 mt-1">
            {stats.exportPermissionsCount}
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-xs">
          <span className="text-[10px] font-semibold text-neutral-500 block uppercase">
            Governance Rights
          </span>
          <p className="text-xl font-bold text-rose-700 mt-1">
            {formData.canManageRoles ? "Yes" : "No"}
          </p>
        </div>
      </div>

      {/* Module-by-Module Breakdown Table */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-900">
              Configured Module Breakdown
            </span>
            <button
              type="button"
              onClick={onEditPermissions}
              className="text-xs font-semibold text-[#006837] hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit Permissions
            </button>
          </div>

          <div className="divide-y divide-neutral-200 text-xs">
            {PERMISSION_MODULES.map((module) => {
              const level = getModuleAccessLevel(module, formData);
              const activePerms = module.permissions.filter((p) => formData[p.key]);

              return (
                <div
                  key={module.id}
                  className="p-3.5 hover:bg-neutral-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 sm:max-w-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-neutral-900">{module.name}</span>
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
                  </div>

                  <div className="flex flex-wrap gap-1.5 flex-1 justify-start sm:justify-end">
                    {activePerms.length > 0 ? (
                      activePerms.map((p) => (
                        <span
                          key={p.key}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium ${p.isSensitive
                              ? "bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                              : "bg-neutral-100 text-neutral-700 border border-neutral-200"
                            }`}
                        >
                          <Check className="w-2.5 h-2.5 text-[#006837]" />
                          {p.label}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-neutral-400 italic">
                        No permissions granted in this module
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* High-Risk Security Advisory & Mandatory Confirmation */}
        {stats.hasHighRiskPermissions && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-amber-900">
                  Security Advisory: Elevated Privileges Detected
                </h4>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  This role configuration grants high-privilege access, which may include{" "}
                  {formData.canManageRoles && <strong>Role & Permission Administration, </strong>}
                  {formData.canDeleteEmployees && <strong>Employee Record Deletion, </strong>}
                  {formData.canDeleteBranches && <strong>Branch Deletion, </strong>}
                  {stats.isCompanyWide && <strong>Company-Wide Global Data Scope, </strong>}
                  {formData.canExportReports && <strong>Payroll Financial Exports. </strong>}
                  Verify that this assignment conforms to the principle of least privilege and executive policy.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 border-t border-amber-200/80 cursor-pointer text-xs font-semibold text-amber-950 select-none">
              <input
                type="checkbox"
                checked={hasAcknowledgedRisk}
                onChange={(e) => setHasAcknowledgedRisk(e.target.checked)}
                className="rounded border-amber-400 text-[#006837] focus:ring-[#006837]"
              />
              <span>
                I acknowledge that this role includes elevated access privileges and verify that it adheres to organizational compliance standards.
              </span>
            </label>
          </div>
        )}
      </div>
      );
}
