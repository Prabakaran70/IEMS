"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Lock,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import {
  RoleWithCount,
  RoleFormData,
  defaultRoleFormData,
  DesignationRoleOption,
  DepartmentRoleOption,
  BranchRoleOption,
  computePermissionStats,
} from "../types";
import { StepDetails } from "./step-details";
import { StepPermissions } from "./step-permissions";
import { StepReview } from "./step-review";
import {
  createRoleAction,
  updateRoleAction,
  checkRoleNameAction,
} from "@/actions/roles";

interface RoleWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRole?: RoleWithCount | null;
  designations?: DesignationRoleOption[];
  departments?: DepartmentRoleOption[];
  branches?: BranchRoleOption[];
  isSuperAdmin?: boolean;
  onSuccess: (roleName: string) => void;
}

export function RoleWizardModal({
  isOpen,
  onClose,
  initialRole = null,
  designations = [],
  departments = [],
  branches = [],
  isSuperAdmin = false,
  onSuccess,
}: RoleWizardModalProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [isPending, startTransition] = useTransition();

  const [formData, setFormData] = useState<RoleFormData>(defaultRoleFormData);
  const [initialSnapshot, setInitialSnapshot] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [hasAcknowledgedRisk, setHasAcknowledgedRisk] = useState(false);

  // Initialize or reset form when modal opens or initialRole changes
  useEffect(() => {
    if (!isOpen) {
      setShowDiscardConfirm(false);
      return;
    }

    if (initialRole) {
      // Find matching designation if role name matches designation title
      const matchedDes = designations.find(
        (d) => d.title.toLowerCase() === initialRole.name.toLowerCase()
      );

      const hasCompanyWideScope =
        initialRole.scopeAttendanceAll ||
        initialRole.scopeLeavesAll ||
        initialRole.scopeOnDutyAll;

      const loadedData: RoleFormData = {
        name: initialRole.name,
        description: initialRole.description || "",
        designationId: matchedDes ? matchedDes.id : "",
        accessScope: hasCompanyWideScope ? "COMPANY_WIDE" : "ASSIGNED",

        canViewEmployees: initialRole.canViewEmployees,
        canCreateEmployees: initialRole.canCreateEmployees,
        canEditEmployees: initialRole.canEditEmployees,
        canDeleteEmployees: initialRole.canDeleteEmployees,

        canViewBranches: initialRole.canViewBranches,
        canCreateBranches: initialRole.canCreateBranches,
        canEditBranches: initialRole.canEditBranches,
        canDeleteBranches: initialRole.canDeleteBranches,

        canViewAttendance: initialRole.canViewAttendance,
        canExportAttendance: initialRole.canExportAttendance,
        scopeAttendanceAll: initialRole.scopeAttendanceAll,

        canViewLeaves: initialRole.canViewLeaves,
        canApproveLeaves: initialRole.canApproveLeaves,
        scopeLeavesAll: initialRole.scopeLeavesAll,
        canManageLeavePolicies:
          (initialRole.isSystem && initialRole.name === "Super Admin") ||
          initialRole.canManageLeavePolicies,

        canViewOnDuty: initialRole.canViewOnDuty,
        canApproveOnDuty: initialRole.canApproveOnDuty,
        scopeOnDutyAll: initialRole.scopeOnDutyAll,

        canViewReports: initialRole.canViewReports,
        canExportReports: initialRole.canExportReports,

        canManageRoles: initialRole.canManageRoles,
        canManageDepartments: initialRole.canManageDepartments,

        canViewAssets: initialRole.canViewAssets ?? true,
        canRequestAssets: initialRole.canRequestAssets ?? true,
        canApproveL1Assets: initialRole.canApproveL1Assets ?? false,
        canManageInventory: initialRole.canManageInventory ?? false,
        canApproveL2Assets: initialRole.canApproveL2Assets ?? false,
        canManageAssetPayments: initialRole.canManageAssetPayments ?? false,
      };

      setFormData(loadedData);
      setInitialSnapshot(JSON.stringify(loadedData));
    } else {
      setFormData(defaultRoleFormData);
      setInitialSnapshot(JSON.stringify(defaultRoleFormData));
    }

    setCurrentStep(1);
    setFieldErrors({});
    setIsDirty(false);
    setHasAcknowledgedRisk(false);
  }, [isOpen, initialRole, designations]);

  // Track if form has unsaved modifications
  useEffect(() => {
    if (initialSnapshot) {
      setIsDirty(JSON.stringify(formData) !== initialSnapshot);
    }
  }, [formData, initialSnapshot]);

  if (!isOpen) return null;

  // Handle safe cancel/close with unsaved changes prompt
  const handleRequestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    onClose();
  };

  // Step 1 validation
  const validateStep1 = async (): Promise<boolean> => {
    const errors: Record<string, string> = {};
    const trimmedName = formData.name.trim();

    if (!trimmedName) {
      errors.name = "Role name is required";
    } else if (trimmedName.length < 2) {
      errors.name = "Role name must be at least 2 characters";
    } else if (trimmedName.length > 50) {
      errors.name = "Role name cannot exceed 50 characters";
    } else if (
      trimmedName.toLowerCase() === "super admin" &&
      (!initialRole || initialRole.name !== "Super Admin")
    ) {
      errors.name = 'Cannot create a custom role named "Super Admin"';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return false;
    }

    // Check uniqueness asynchronously
    const res = await checkRoleNameAction(trimmedName, initialRole?.id);
    if (res.success && res.data && !res.data.available) {
      setFieldErrors({ name: `A role with name "${trimmedName}" already exists` });
      return false;
    }

    setFieldErrors({});
    return true;
  };

  // Navigation handlers
  const handleNext = async () => {
    if (currentStep === 1) {
      const isValid = await validateStep1();
      if (!isValid) return;
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    }
  };

  const handleBack = () => {
    if (currentStep === 2) setCurrentStep(1);
    if (currentStep === 3) setCurrentStep(2);
  };

  // Final submission on Step 3
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const stats = computePermissionStats(formData);
    if (stats.hasHighRiskPermissions && !hasAcknowledgedRisk) {
      toast.error(
        "Please acknowledge the elevated security privileges checkbox before continuing."
      );
      return;
    }

    startTransition(async () => {
      let res;
      // Extract payload
      const { designationId, accessScope, ...payload } = formData;

      if (initialRole) {
        res = await updateRoleAction(initialRole.id, payload);
      } else {
        res = await createRoleAction(payload);
      }

      if (res.success) {
        toast.success(
          initialRole
            ? `Role "${formData.name}" successfully updated.`
            : `Role "${formData.name}" successfully created.`
        );
        onSuccess(formData.name);
      } else {
        toast.error(res.error || "Failed to save role");
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors);
          // If error is in role name, jump back to Step 1
          if (res.fieldErrors.name) {
            setCurrentStep(1);
          }
        }
      }
    });
  };

  const stats = computePermissionStats(formData);
  const isSubmitDisabled =
    isPending || (stats.hasHighRiskPermissions && !hasAcknowledgedRisk);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-900/60 backdrop-blur-2xs transition-opacity"
        onClick={handleRequestClose}
      />

      {/* Main Wizard Dialog */}
      <div
        className="relative w-full max-w-4xl bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92dvh] sm:max-h-[92vh] animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Wizard Header */}
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-neutral-200 bg-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-[#E8F4ED] text-[#006837] rounded-lg">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-neutral-900 leading-tight">
                  {initialRole ? `Edit Role: ${initialRole.name}` : "Create New Role"}
                </h2>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Guided 3-Step Role & RBAC Access Control Wizard
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRequestClose}
              className="text-neutral-400 hover:text-neutral-800 p-2 rounded-lg hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Step Visual Progress Stepper */}
            <div className="px-4 sm:px-6 py-3 sm:py-3.5 bg-neutral-50/80 border-b border-neutral-200 shrink-0 overflow-x-auto">
              <div className="flex items-center justify-between max-w-2xl mx-auto">
                {/* Step 1 Indicator */}
                <div
                  onClick={() => setCurrentStep(1)}
                  className="flex items-center gap-2.5 cursor-pointer group"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${currentStep === 1
                        ? "bg-[#006837] text-white ring-4 ring-emerald-100 shadow-xs"
                        : currentStep > 1
                          ? "bg-emerald-600 text-white"
                          : "bg-neutral-200 text-neutral-600"
                      }`}
                  >
                    {currentStep > 1 ? <Check className="w-3.5 h-3.5" /> : "1"}
                  </div>
                  <div className="hidden sm:block text-left">
                    <span className="text-[10px] text-neutral-500 font-medium uppercase tracking-wider block">
                      Step 1
                    </span>
                    <span
                      className={`text-xs font-semibold ${currentStep === 1 ? "text-[#006837]" : "text-neutral-800"
                        }`}
                    >
                      Role Details
                    </span>
                  </div>
                </div>

                {/* Stepper Divider */}
                <div
                  className={`flex-1 h-0.5 mx-3 transition-colors ${currentStep >= 2 ? "bg-emerald-600" : "bg-neutral-200"
                    }`}
                />

                {/* Step 2 Indicator */}
                <div
                  onClick={() => {
                    if (formData.name.trim().length >= 2) setCurrentStep(2);
                  }}
                  className={`flex items-center gap-2.5 ${formData.name.trim().length >= 2 ? "cursor-pointer group" : "cursor-not-allowed opacity-60"
                    }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${currentStep === 2
                        ? "bg-[#006837] text-white ring-4 ring-emerald-100 shadow-xs"
                        : currentStep > 2
                          ? "bg-emerald-600 text-white"
                          : "bg-neutral-200 text-neutral-600"
                      }`}
                  >
                    {currentStep > 2 ? <Check className="w-3.5 h-3.5" /> : "2"}
                  </div>
                  <div className="hidden sm:block text-left">
                    <span className="text-[10px] text-neutral-500 font-medium uppercase tracking-wider block">
                      Step 2
                    </span>
                    <span
                      className={`text-xs font-semibold ${currentStep === 2 ? "text-[#006837]" : "text-neutral-800"
                        }`}
                    >
                      Permissions
                    </span>
                  </div>
                </div>

                {/* Stepper Divider */}
                <div
                  className={`flex-1 h-0.5 mx-3 transition-colors ${currentStep >= 3 ? "bg-emerald-600" : "bg-neutral-200"
                    }`}
                />

                {/* Step 3 Indicator */}
                <div
                  onClick={() => {
                    if (formData.name.trim().length >= 2) setCurrentStep(3);
                  }}
                  className={`flex items-center gap-2.5 ${formData.name.trim().length >= 2 ? "cursor-pointer group" : "cursor-not-allowed opacity-60"
                    }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${currentStep === 3
                        ? "bg-[#006837] text-white ring-4 ring-emerald-100 shadow-xs"
                        : "bg-neutral-200 text-neutral-600"
                      }`}
                  >
                    3
                  </div>
                  <div className="hidden sm:block text-left">
                    <span className="text-[10px] text-neutral-500 font-medium uppercase tracking-wider block">
                      Step 3
                    </span>
                    <span
                      className={`text-xs font-semibold ${currentStep === 3 ? "text-[#006837]" : "text-neutral-800"
                        }`}
                    >
                      Review & Create
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Wizard Scrollable Content Body */}
              <div className="p-4 sm:p-6 overflow-y-auto flex-1">
                {currentStep === 1 && (
                  <StepDetails
                    formData={formData}
                    setFormData={setFormData}
                    fieldErrors={fieldErrors}
                    setFieldErrors={setFieldErrors}
                    designations={designations}
                    departments={departments}
                    branches={branches}
                    isEditing={Boolean(initialRole)}
                  />
                )}

                {currentStep === 2 && (
                  <StepPermissions
                    formData={formData}
                    setFormData={setFormData}
                    isSuperAdmin={isSuperAdmin}
                  />
                )}

                {currentStep === 3 && (
                  <StepReview
                    formData={formData}
                    designations={designations}
                    departments={departments}
                    branches={branches}
                    isEditing={Boolean(initialRole)}
                    onEditDetails={() => setCurrentStep(1)}
                    onEditPermissions={() => setCurrentStep(2)}
                    hasAcknowledgedRisk={hasAcknowledgedRisk}
                    setHasAcknowledgedRisk={setHasAcknowledgedRisk}
                  />
                )}
              </div>

              {/* Wizard Footer Controls */}
                <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-neutral-200 bg-neutral-50/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div>
                    {currentStep > 1 ? (
                      <button
                        type="button"
                        onClick={handleBack}
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-neutral-700 hover:text-neutral-900 hover:bg-neutral-200/80 rounded-lg transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        Back
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRequestClose}
                        className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/80 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {currentStep < 3 ? (
                      <button
                        type="button"
                        onClick={handleNext}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-lg shadow-sm transition-all active:scale-98"
                      >
                        Continue
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isSubmitDisabled}
                        className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-lg shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-98"
                      >
                        {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {initialRole ? "Save Role Changes" : "Create Role"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Discard Changes Prompt Modal */}
              {showDiscardConfirm && (
                <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
                  <div
                    className="fixed inset-0 bg-neutral-900/40 backdrop-blur-2xs"
                    onClick={() => setShowDiscardConfirm(false)}
                  />
                  <div className="relative w-full max-w-sm bg-white border border-neutral-200 rounded-xl p-5 shadow-xl z-10 space-y-3">
                    <div className="flex items-center gap-2.5 text-amber-600 font-bold text-sm">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <span>Discard Unsaved Changes?</span>
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      You have uncommitted modifications in this wizard. Exiting now will lose all unsaved role configuration details.
                    </p>
                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowDiscardConfirm(false)}
                        className="px-3.5 py-1.5 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors"
                      >
                        Keep Editing
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmDiscard}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
                      >
                        Discard & Exit
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            );
}
