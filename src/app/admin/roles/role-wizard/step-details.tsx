"use client";

import React, { useState } from "react";
import {
  Shield,
  Briefcase,
  Building2,
  Globe,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Search,
} from "lucide-react";
import {
  RoleFormData,
  DesignationRoleOption,
  DepartmentRoleOption,
  BranchRoleOption,
} from "../types";

interface StepDetailsProps {
  formData: RoleFormData;
  setFormData: React.Dispatch<React.SetStateAction<RoleFormData>>;
  fieldErrors: Record<string, string>;
  setFieldErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  designations?: DesignationRoleOption[];
  departments?: DepartmentRoleOption[];
  branches?: BranchRoleOption[];
  isEditing?: boolean;
}

export function StepDetails({
  formData,
  setFormData,
  fieldErrors,
  setFieldErrors,
  designations = [],
  departments = [],
  branches = [],
  isEditing = false,
}: StepDetailsProps) {
  const [designationSearch, setDesignationSearch] = useState("");

  const handleScopeChange = (scope: "ASSIGNED" | "COMPANY_WIDE") => {
    setFormData((prev) => ({
      ...prev,
      accessScope: scope,
      // When company-wide is selected, enable global flags; when assigned, disable them
      scopeAttendanceAll: scope === "COMPANY_WIDE",
      scopeLeavesAll: scope === "COMPANY_WIDE",
      scopeOnDutyAll: scope === "COMPANY_WIDE",
    }));
  };

  const handleNameChange = (val: string) => {
    setFormData((prev) => ({ ...prev, name: val }));
    if (fieldErrors.name) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  const selectedDesignation = designations.find(
    (d) => d.id === formData.designationId
  );

  const filteredDesignations = designations.filter((d) => {
    const q = designationSearch.toLowerCase();
    const titleMatch = d.title.toLowerCase().includes(q);
    const deptMatch = d.department?.name.toLowerCase().includes(q) || false;
    return titleMatch || deptMatch;
  });

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="border-b border-neutral-200 pb-4">
        <h2 className="text-base font-bold text-neutral-900">
          Step 1: Role Details & Organizational Scope
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Define the identity, responsibilities, and operational boundary of this role.
        </p>
      </div>

      {/* Role Name & Description Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* A. Role Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-neutral-800">
            Role Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Enter role name (e.g. HR Manager, Branch Auditor, IT Specialist)"
            className={`w-full px-3.5 py-2.5 text-xs bg-white border rounded-lg focus:outline-hidden transition-all ${
              fieldErrors.name
                ? "border-rose-300 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                : "border-neutral-300 focus:border-[#006837] focus:ring-1 focus:ring-[#006837]"
            }`}
          />
          {fieldErrors.name ? (
            <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {fieldErrors.name}
            </p>
          ) : (
            <p className="text-[11px] text-neutral-500 mt-1">
              Examples of role concepts include HR Manager, HR Admin, IT Manager, or Branch Manager.
            </p>
          )}

          {/* Quick-fill suggestions from Department Designations */}
          {designations.length > 0 && (
            <div className="mt-2 pt-2 border-t border-neutral-100">
              <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wide block mb-1.5">
                Suggested from Department Designations:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {designations.map((d) => {
                  const isSelected =
                    formData.designationId === d.id ||
                    formData.name.toLowerCase() === d.title.toLowerCase();
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setFormData((prev) => ({
                          ...prev,
                          name: d.title,
                          designationId: d.id,
                          description:
                            prev.description.trim() === ""
                              ? `Access authority and permissions for ${d.title}${
                                  d.department?.name ? ` in ${d.department.name}` : ""
                                }.`
                              : prev.description,
                        }));
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-md border transition-all flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? "bg-[#E8F4ED] border-[#A9D8BC] text-[#006837] font-semibold shadow-2xs"
                          : "bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-700"
                      }`}
                    >
                      <span>{d.title}</span>
                      {d.department?.name && (
                        <span className="text-[10px] text-neutral-400 font-normal">
                          ({d.department.name})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* B. Role Description */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-neutral-800">
            Description <span className="text-neutral-400 font-normal">(Optional)</span>
          </label>
          <textarea
            rows={2}
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
            placeholder="Describe what this role is responsible for"
            className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837] resize-none"
          />
          <p className="text-[11px] text-neutral-500">
            Explain the responsibilities and access level of this role.
          </p>
        </div>
      </div>

      {/* C. Job Designation vs Application Role Separation */}
      <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#006837]" />
              <h3 className="text-xs font-bold text-neutral-900">
                Designation Link & Separation
              </h3>
              <span className="text-[10px] bg-emerald-100 text-[#006837] font-semibold px-2 py-0.5 rounded-full">
                RBAC Architecture
              </span>
            </div>
            <p className="text-[11px] text-neutral-600 mt-1 leading-relaxed">
              <strong>Designation vs Application Role:</strong> A designation represents an employee's organizational job title (e.g. Accountant, Branch Manager), while an application role defines their software CRUD permissions. You may optionally associate this role with an existing job designation for alignment.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
              Associate with Job Designation (Optional)
            </label>
            <select
              value={formData.designationId || ""}
              onChange={(e) => {
                const desId = e.target.value;
                const des = designations.find((d) => d.id === desId);
                setFormData((prev) => ({
                  ...prev,
                  designationId: desId,
                  // Auto-sync role name with selected designation title
                  name: des ? des.title : prev.name,
                  description:
                    prev.description.trim() === "" && des
                      ? `Access authority and permissions for ${des.title}${
                          des.department?.name ? ` in ${des.department.name}` : ""
                        }.`
                      : prev.description,
                }));
              }}
              className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837]"
            >
              <option value="">-- None (Independent Application Role) --</option>
              {departments.map((dept) => {
                const deptDes = designations.filter((d) => d.departmentId === dept.id);
                if (deptDes.length === 0) return null;
                return (
                  <optgroup key={dept.id} label={`${dept.name} (${dept.code})`}>
                    {deptDes.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} • {dept.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
              {designations.filter((d) => !d.departmentId).length > 0 && (
                <optgroup label="Branch & General Designations">
                  {designations
                    .filter((d) => !d.departmentId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} • General
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="flex items-center text-xs text-neutral-600 bg-white border border-neutral-200 rounded-lg p-3">
            {selectedDesignation ? (
              <div className="space-y-0.5">
                <span className="font-semibold text-neutral-900 block">
                  Mapped to: {selectedDesignation.title}
                </span>
                <span className="text-[11px] text-neutral-500 block">
                  Department: {selectedDesignation.department?.name || "General Organization"}
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-neutral-500">
                Independent role. Can be assigned to staff across designations as needed.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* D. Access Scope Selection */}
      <div className="space-y-3">
        <div>
          <h3 className="text-xs font-bold text-neutral-900 flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#006837]" />
            Access Scope & Organizational Boundaries <span className="text-rose-500">*</span>
          </h3>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Control the geographical and departmental boundary of records accessible to users with this role.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Assigned Branches / Departments (Default / Least Privileged) */}
          <div
            onClick={() => handleScopeChange("ASSIGNED")}
            className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
              formData.accessScope === "ASSIGNED"
                ? "border-[#006837] bg-[#E8F4ED]/40 shadow-xs"
                : "border-neutral-200 bg-white hover:border-neutral-300"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`p-2 rounded-lg ${
                    formData.accessScope === "ASSIGNED"
                      ? "bg-[#006837] text-white"
                      : "bg-neutral-100 text-neutral-600"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-neutral-900">
                    Assigned Branches / Departments
                  </h4>
                  <span className="inline-block mt-0.5 text-[10px] font-semibold bg-emerald-100 text-[#006837] px-2 py-0.5 rounded-full">
                    Recommended (Least Privileged)
                  </span>
                </div>
              </div>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  formData.accessScope === "ASSIGNED"
                    ? "border-[#006837] bg-[#006837]"
                    : "border-neutral-300"
                }`}
              >
                {formData.accessScope === "ASSIGNED" && (
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </div>
            </div>

            <p className="text-[11px] text-neutral-600 mt-3 leading-relaxed">
              Access is strictly limited to the branches or departments explicitly assigned to the user. Users cannot view or modify staff records, punch logs, or approvals outside their designated units.
            </p>

            <div className="mt-3 pt-2.5 border-t border-neutral-200/80 flex items-center justify-between text-[10px] text-neutral-500">
              <span>Enforced on server & database</span>
              <span className="font-semibold text-neutral-700">
                {branches.length} branches • {departments.length} departments
              </span>
            </div>
          </div>

          {/* Card 2: All Branches / Company-Wide (Elevated Access) */}
          <div
            onClick={() => handleScopeChange("COMPANY_WIDE")}
            className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
              formData.accessScope === "COMPANY_WIDE"
                ? "border-amber-500 bg-amber-50/50 shadow-xs"
                : "border-neutral-200 bg-white hover:border-neutral-300"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`p-2 rounded-lg ${
                    formData.accessScope === "COMPANY_WIDE"
                      ? "bg-amber-600 text-white"
                      : "bg-neutral-100 text-neutral-600"
                  }`}
                >
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-neutral-900">
                    All Branches / Company-Wide
                  </h4>
                  <span className="inline-block mt-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                    Sensitive Global Access
                  </span>
                </div>
              </div>
              <div
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  formData.accessScope === "COMPANY_WIDE"
                    ? "border-amber-600 bg-amber-600"
                    : "border-neutral-300"
                }`}
              >
                {formData.accessScope === "COMPANY_WIDE" && (
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </div>
            </div>

            <p className="text-[11px] text-neutral-600 mt-3 leading-relaxed">
              Access extends across the entire company, subject to permissions granted. Users can see attendance, leave requests, and workforce data across all physical locations.
            </p>

            <div className="mt-3 pt-2.5 border-t border-amber-200/80 flex items-center gap-1.5 text-[10px] text-amber-800 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span>Sensitive Privilege: Restrict to central executives or auditors.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
