"use client";

import React, { useState } from "react";
import {
  Users,
  Building2,
  Clock,
  Calendar,
  Compass,
  BarChart3,
  Laptop,
  Lock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  HelpCircle,
  Shield,
  Layers,
  Info,
} from "lucide-react";
import {
  RoleFormData,
  PermissionModuleGroup,
  PERMISSION_MODULES,
  ModuleAccessLevel,
  getModuleAccessLevel,
  applyModuleAccessLevel,
  applyPresetToForm,
  AccessPresetKey,
  PermissionKey,
} from "../types";

interface StepPermissionsProps {
  formData: RoleFormData;
  setFormData: React.Dispatch<React.SetStateAction<RoleFormData>>;
  isSuperAdmin?: boolean;
}

export function StepPermissions({
  formData,
  setFormData,
  isSuperAdmin = false,
}: StepPermissionsProps) {
  // Collapsed / expanded state for cards
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    employee_directory: true, // first module expanded by default
  });

  // Current active preset mode
  const [activePreset, setActivePreset] = useState<"readonly" | "department" | "custom">("custom");
  const [presetConfirmModal, setPresetConfirmModal] = useState<AccessPresetKey | null>(null);

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    PERMISSION_MODULES.forEach((m) => {
      next[m.id] = expand;
    });
    setExpandedModules(next);
  };

  // Checkbox toggle
  const handlePermissionToggle = (key: PermissionKey) => {
    setActivePreset("custom");
    setFormData((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Change access level for a module
  const handleLevelChange = (module: PermissionModuleGroup, level: ModuleAccessLevel) => {
    setActivePreset("custom");
    setFormData((prev) => applyModuleAccessLevel(module.id, level, prev));
  };

  // Preset application with confirmation check
  const handleApplyPresetClick = (preset: AccessPresetKey) => {
    const isDirty = Object.values(formData).some((v) => typeof v === "boolean" && v);
    if (isDirty) {
      setPresetConfirmModal(preset);
    } else {
      executeApplyPreset(preset);
    }
  };

  const executeApplyPreset = (preset: AccessPresetKey) => {
    setFormData((prev) => applyPresetToForm(preset, prev));
    setActivePreset(preset === "clear" ? "custom" : preset);
    setPresetConfirmModal(null);
  };

  // Icon mapping
  const renderIcon = (name: string, className = "w-4 h-4") => {
    switch (name) {
      case "Users":
        return <Users className={className} />;
      case "Building2":
        return <Building2 className={className} />;
      case "Clock":
        return <Clock className={className} />;
      case "Calendar":
        return <Calendar className={className} />;
      case "Compass":
        return <Compass className={className} />;
      case "BarChart3":
        return <BarChart3 className={className} />;
      case "Laptop":
        return <Laptop className={className} />;
      case "ShieldAlert":
        return <Lock className={className} />;
      default:
        return <Shield className={className} />;
    }
  };

  // Color badges for access levels
  const getLevelBadge = (level: ModuleAccessLevel) => {
    switch (level) {
      case "NO_ACCESS":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200">
            No Access
          </span>
        );
      case "VIEW_ONLY":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            View Only
          </span>
        );
      case "MANAGE":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-[#006837] border border-emerald-200">
            Manage
          </span>
        );
      case "APPROVE":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            Approve
          </span>
        );
      case "CUSTOM":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            Custom
          </span>
        );
    }
  };

  // High-risk active items list
  const activeSensitive = PERMISSION_MODULES.flatMap((m) =>
    m.permissions.filter((p) => p.isSensitive && formData[p.key])
  );

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-base font-bold text-neutral-900">
            Step 2: Module Permissions & CRUD Access
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Configure authorities across the 8 functional HRMS modules using presets or granular switches.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => handleExpandAll(true)}
            className="text-[11px] font-medium text-[#006837] hover:underline"
          >
            Expand All
          </button>
          <span className="text-neutral-300">•</span>
          <button
            type="button"
            onClick={() => handleExpandAll(false)}
            className="text-[11px] font-medium text-neutral-500 hover:text-neutral-700"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* A. Access Presets Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#006837]" />
                <span className="text-xs font-bold text-neutral-900">
                  Access Presets
                </span>
                <span className="text-[10px] text-neutral-500">
                  (Quick baseline configurations)
                </span>
              </div>
              <span className="text-[11px] text-neutral-500">
                Active Mode:{" "}
                <strong className="text-neutral-900 capitalize">
                  {activePreset === "custom" ? "Custom Access" : `${activePreset} Preset`}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Preset 1: Read Only */}
              <button
                type="button"
                onClick={() => handleApplyPresetClick("readonly")}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${activePreset === "readonly"
                    ? "bg-[#E8F4ED] border-[#006837] ring-1 ring-[#006837]"
                    : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900">
                    1. Read Only (Auditor)
                  </span>
                  {activePreset === "readonly" && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#006837]" />
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  View permitted information across modules without creating, editing, approving, or deleting.
                </p>
              </button>

              {/* Preset 2: Department Access */}
              <button
                type="button"
                onClick={() => handleApplyPresetClick("department")}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${activePreset === "department"
                    ? "bg-[#E8F4ED] border-[#006837] ring-1 ring-[#006837]"
                    : "bg-neutral-50 border-neutral-200 hover:bg-neutral-100"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900">
                    2. Department Access
                  </span>
                  {activePreset === "department" && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#006837]" />
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Operational department capabilities (attendance, leaves, duty, assets) without global admin rights.
                </p>
              </button>

              {/* Preset 3: Custom Access */}
              <div
                className={`p-3 rounded-lg border text-left ${activePreset === "custom"
                    ? "bg-amber-50/50 border-amber-300 ring-1 ring-amber-300"
                    : "bg-neutral-50 border-neutral-200"
                  }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900">
                    3. Custom Access
                  </span>
                  {activePreset === "custom" && (
                    <span className="text-[10px] text-amber-700 font-semibold">Active</span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Individually configure specific CRUD switches across each module card below.
                </p>
              </div>
            </div>
          </div>

          {/* Preset Overwrite Confirmation Dialog */}
          {presetConfirmModal && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Applying this preset will overwrite your current permission selections. Continue?
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPresetConfirmModal(null)}
                    className="px-2.5 py-1 text-[11px] bg-white border border-neutral-300 rounded font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => executeApplyPreset(presetConfirmModal)}
                    className="px-2.5 py-1 text-[11px] bg-[#006837] text-white rounded font-semibold hover:bg-[#004D29]"
                  >
                    Apply Preset
                  </button>
                </div>
              </div>
      )}

              {/* Sensitive Permission Alert Banner (if any sensitive permission is enabled) */}
              {activeSensitive.length > 0 && (
                <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Sensitive Permissions Active ({activeSensitive.length})</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    This role includes sensitive or elevated privileges (e.g.{" "}
                    <strong>{activeSensitive.map((s) => s.label).join(", ")}</strong>).
                    Ensure these capabilities are strictly necessary for the intended personnel.
                  </p>
                </div>
              )}

              {/* C. 8 Expandable Module Cards (Responsive 2-column on desktop, 1-column on mobile) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {PERMISSION_MODULES.map((module) => {
                  const isExpanded = Boolean(expandedModules[module.id]);
                  const currentLevel = getModuleAccessLevel(module, formData);
                  const activeCount = module.permissions.filter((p) => formData[p.key]).length;
                  const totalCount = module.permissions.length;

                  return (
                    <div
                      key={module.id}
                      className={`bg-white border rounded-xl overflow-hidden shadow-xs transition-all ${activeCount > 0 ? "border-neutral-300" : "border-neutral-200"
                        }`}
                    >
                      {/* Card Header */}
                      <div
                        onClick={() => toggleModule(module.id)}
                        className="p-4 cursor-pointer hover:bg-neutral-50/80 transition-colors flex items-start justify-between gap-3 select-none"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`p-2 rounded-lg shrink-0 mt-0.5 ${activeCount > 0
                                ? "bg-[#E8F4ED] text-[#006837]"
                                : "bg-neutral-100 text-neutral-500"
                              }`}
                          >
                            {renderIcon(module.iconName)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-xs font-bold text-neutral-900">
                                {module.name}
                              </h3>
                              {getLevelBadge(currentLevel)}
                            </div>
                            <p className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                              {module.description}
                            </p>
                            <div className="text-[10px] text-neutral-500 mt-1 font-mono">
                              {activeCount} of {totalCount} permissions enabled
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            aria-label={isExpanded ? "Collapse module" : "Expand module"}
                            className="p-1 text-neutral-400 hover:text-neutral-700"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Quick Level Selector Shortcuts */}
                      <div className="px-4 py-2 bg-neutral-50/60 border-t border-b border-neutral-100 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                          Quick Level:
                        </span>
                        <div className="flex items-center gap-1 flex-wrap">
                          {module.supportedLevels.map((lvl) => {
                            const isSelected = currentLevel === lvl;
                            const label =
                              lvl === "NO_ACCESS"
                                ? "None"
                                : lvl === "VIEW_ONLY"
                                  ? "View"
                                  : lvl === "MANAGE"
                                    ? "Manage"
                                    : lvl === "APPROVE"
                                      ? "Approve"
                                      : "Custom";

                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLevelChange(module, lvl);
                                }}
                                className={`px-2 py-0.5 text-[10px] rounded font-medium transition-colors ${isSelected
                                    ? "bg-[#006837] text-white font-semibold"
                                    : "bg-white text-neutral-700 hover:bg-neutral-200 border border-neutral-200"
                                  }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Expanded Granular Permissions */}
                      {isExpanded && (
                        <div className="p-4 space-y-3 bg-white divide-y divide-neutral-100">
                          {module.permissions.map((perm) => {
                            const isChecked = Boolean(formData[perm.key]);

                            return (
                              <div
                                key={perm.key}
                                className={`pt-2.5 first:pt-0 flex items-start justify-between gap-3 ${perm.isSensitive && isChecked ? "bg-amber-50/40 p-2 rounded-lg" : ""
                                  }`}
                              >
                                <label className="flex items-start gap-2.5 cursor-pointer text-left select-none flex-1">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => handlePermissionToggle(perm.key)}
                                    className="mt-0.5 rounded border-neutral-300 text-[#006837] focus:ring-[#006837]"
                                  />
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-neutral-900">
                                        {perm.label}
                                      </span>
                                      {perm.isSensitive && (
                                        <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                                          Sensitive
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-neutral-500 mt-0.5">
                                      {perm.description}
                                    </p>
                                    {perm.isSensitive && isChecked && perm.sensitiveWarning && (
                                      <p className="text-[10px] text-amber-800 font-medium mt-1 flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3 shrink-0 text-amber-600" />
                                        {perm.sensitiveWarning}
                                      </p>
                                    )}
                                  </div>
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
}
