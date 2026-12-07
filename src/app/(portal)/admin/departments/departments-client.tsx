"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RoleLevel } from "@prisma/client";
import {
  Building2,
  Building,
  Plus,
  Search,
  Users,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  UserCheck,
  Briefcase,
  Layers,
  X,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  createDepartmentAction,
  updateDepartmentAction,
  deleteDepartmentAction,
} from "@/actions/departments";

export interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  description: string | null;
  departmentHeadId: string | null;
  departmentHead: {
    id: string;
    name: string;
    employeeId: string;
    email: string;
  } | null;
  designations?: {
    id: string;
    title: string;
    roleLevel: RoleLevel;
    _count?: {
      users: number;
    };
  }[];
  _count: {
    users: number;
  };
}

export interface CandidateUser {
  id: string;
  name: string;
  employeeId: string;
  email: string;
  managedDepartment?: {
    id: string;
    name: string;
  } | null;
}

interface DepartmentsClientProps {
  departments: DepartmentItem[];
  availableHeads: CandidateUser[];
  isSuperAdmin?: boolean;
  canManageDepartments?: boolean;
}

export function DepartmentsClient({
  departments,
  availableHeads,
  isSuperAdmin = false,
  canManageDepartments = false,
}: DepartmentsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentItem | null>(null);
  const [deletingDept, setDeletingDept] = useState<DepartmentItem | null>(null);

  const [formData, setFormData] = useState<{
    name: string;
    code: string;
    description: string;
    departmentHeadId: string;
    designations: string[];
  }>({
    name: "",
    code: "",
    description: "",
    departmentHeadId: "",
    designations: [],
  });

  const [newDesignationInput, setNewDesignationInput] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Search filtering
  const filteredDepartments = departments.filter((dept) => {
    const q = searchQuery.toLowerCase();
    const matchRoles = dept.designations?.some((d) =>
      d.title.toLowerCase().includes(q)
    );
    return (
      dept.name.toLowerCase().includes(q) ||
      dept.code.toLowerCase().includes(q) ||
      (dept.description && dept.description.toLowerCase().includes(q)) ||
      (dept.departmentHead && dept.departmentHead.name.toLowerCase().includes(q)) ||
      Boolean(matchRoles)
    );
  });

  const totalAssignedStaff = departments.reduce(
    (acc, d) => acc + (d._count?.users || 0),
    0
  );
  const activeHeadsCount = departments.filter((d) => d.departmentHeadId).length;

  const openCreateModal = () => {
    setEditingDept(null);
    setFormData({
      name: "",
      code: "",
      description: "",
      departmentHeadId: "",
      designations: [],
    });
    setNewDesignationInput("");
    setFieldErrors({});
    setIsCreateModalOpen(true);
  };

  const openEditModal = (dept: DepartmentItem) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      code: dept.code,
      description: dept.description || "",
      departmentHeadId: dept.departmentHeadId || "",
      designations: dept.designations ? dept.designations.map((d) => d.title) : [],
    });
    setNewDesignationInput("");
    setFieldErrors({});
    setIsCreateModalOpen(true);
  };

  const handleAddDesignation = () => {
    const trimmed = newDesignationInput.trim();
    if (!trimmed) return;
    if (formData.designations.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`"${trimmed}" is already added.`);
      return;
    }
    setFormData((prev) => ({
      ...prev,
      designations: [...prev.designations, trimmed],
    }));
    setNewDesignationInput("");
  };

  const handleRemoveDesignation = (indexToRemove: number) => {
    setFormData((prev) => ({
      ...prev,
      designations: prev.designations.filter((_, idx) => idx !== indexToRemove),
    }));
  };

  const handleSaveDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    startTransition(async () => {
      let res;
      if (editingDept) {
        res = await updateDepartmentAction(editingDept.id, formData);
      } else {
        res = await createDepartmentAction(formData);
      }

      if (res.success) {
        setIsCreateModalOpen(false);
        toast.success(
          editingDept
            ? `Department "${formData.name}" successfully updated.`
            : `Department "${formData.name}" successfully created.`
        );
        router.refresh();
      } else {
        toast.error(res.error || "Failed to save department");
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
      }
    });
  };

  const handleDeleteDepartment = () => {
    if (!deletingDept) return;

    startTransition(async () => {
      const res = await deleteDepartmentAction(deletingDept.id);
      if (res.success) {
        setDeletingDept(null);
        toast.success(`Department "${deletingDept.name}" deleted.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete department");
      }
    });
  };

  return (
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-[#E8F4ED] text-[#006837] rounded-lg">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#111827] tracking-tight">
                  Head Office & Corporate Departments
                </h1>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Organize Head Office (HQ-001) internal business units, department leadership, and corporate staffing.
                </p>
              </div>
            </div>
          </div>

          {canManageDepartments && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold rounded-lg shadow-xs transition-all active:scale-95 shrink-0 focus:ring-2 focus:ring-[#FFD200]"
            >
              <Plus className="w-4 h-4" />
              Add Department
            </button>
          )}
        </div>



        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">
                Corporate Departments
              </span>
              <Layers className="w-4 h-4 text-neutral-400" />
            </div>
            <p className="text-2xl font-bold text-neutral-900 mt-2">
              {departments.length}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              Active organizational units
            </p>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">
                Department Heads Assigned
              </span>
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-neutral-900 mt-2">
              {activeHeadsCount}
            </p>
            <p className="text-[11px] text-emerald-600 font-medium mt-1">
              {departments.length - activeHeadsCount === 0
                ? "All departments staffed"
                : `${departments.length - activeHeadsCount} pending head assignment`}
            </p>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">
                Total Corporate Staff
              </span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-bold text-neutral-900 mt-2">
              {totalAssignedStaff}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              Employees in Head Office divisions
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search departments or heads..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837] transition-colors"
            />
          </div>
          <div className="text-xs text-[#6B7280] self-end sm:self-auto font-mono">
            Showing {filteredDepartments.length} of {departments.length} departments
          </div>
        </div>

        {/* Departments Table */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-[#F1F3F5] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#374151] uppercase tracking-wider">
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Department Head</th>
                  <th className="py-3.5 px-4">Configured Roles</th>
                  <th className="py-3.5 px-4 text-center">Assigned Staff</th>
                  <th className="py-3.5 px-4">Description</th>
                  {canManageDepartments && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-xs">
                {filteredDepartments.map((dept) => (
                  <tr
                    key={dept.id}
                    className="hover:bg-[#E8F4ED]/20 transition-colors"
                  >
                    <td className="py-4 px-4 font-semibold text-[#111827]">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#E8F4ED] text-[#006837] flex items-center justify-center font-bold text-xs shrink-0">
                          {dept.code.slice(0, 2)}
                        </div>
                        <div>
                          <span className="text-sm font-semibold text-neutral-900 block">
                            {dept.name}
                          </span>
                          <span className="text-[11px] text-neutral-400 font-normal">
                            HQ Division
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 bg-neutral-100 border border-neutral-200 text-neutral-700 rounded-md font-mono text-[11px] font-bold">
                        {dept.code}
                      </span>
                    </td>

                    <td className="py-4 px-4">
                      {dept.departmentHead ? (
                        <div>
                          <span className="font-semibold text-neutral-900 block">
                            {dept.departmentHead.name}
                          </span>
                          <span className="text-[11px] text-neutral-500 font-mono">
                            {dept.departmentHead.employeeId} • {dept.departmentHead.email}
                          </span>
                        </div>
                      ) : (
                        <span className="text-neutral-400 italic text-[11px]">
                          Unassigned Head
                        </span>
                      )}
                    </td>

                    {/* Configured Roles / Designations */}
                    <td className="py-4 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {dept.designations && dept.designations.length > 0 ? (
                          dept.designations.map((des) => (
                            <span
                              key={des.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-neutral-100 text-neutral-800 border border-neutral-200"
                            >
                              <Briefcase className="w-3 h-3 text-neutral-500" />
                              <span>{des.title}</span>
                              <span className="text-[10px] text-neutral-400 font-mono">
                                ({des._count?.users || 0})
                              </span>
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-neutral-400 italic">
                            No roles added
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-neutral-100 text-neutral-700">
                        <Users className="w-3.5 h-3.5 text-neutral-500" />
                        {dept._count?.users || 0}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-neutral-600 max-w-xs truncate">
                      {dept.description || (
                        <span className="text-neutral-400 italic">No description</span>
                      )}
                    </td>

                    {canManageDepartments && (
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openEditModal(dept)}
                            className="p-1.5 text-neutral-600 hover:text-[#006837] hover:bg-[#E8F4ED] rounded-md transition-colors"
                            title="Edit Department"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setDeletingDept(dept)}
                            className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="Delete Department"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {filteredDepartments.length === 0 && (
                  <tr>
                    <td colSpan={canManageDepartments ? 7 : 6} className="py-12 text-center text-neutral-500">
                      <Building className="w-8 h-8 mx-auto text-neutral-300 mb-2" />
                      <p className="font-semibold text-neutral-700">
                        No departments found
                      </p>
                      <p className="text-xs mt-1">Try creating a new department</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create / Edit Department Modal */}
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title={
            editingDept
              ? `Edit Department: ${editingDept.name}`
              : "Add Corporate Department"
          }
          description="Establish internal organizational division under Head Office."
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Human Resources"
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837]"
                />
                {fieldErrors.name && (
                  <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="e.g. HR"
                  maxLength={15}
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837] uppercase font-mono"
                />
                {fieldErrors.code && (
                  <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.code}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Department Head (Optional)
              </label>
              <select
                value={formData.departmentHeadId}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    departmentHeadId: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837]"
              >
                <option value="">-- No Department Head Assigned --</option>
                {availableHeads.map((user) => {
                  const isHeadingOther =
                    user.managedDepartment &&
                    (!editingDept || user.managedDepartment.id !== editingDept.id);
                  return (
                    <option
                      key={user.id}
                      value={user.id}
                      disabled={Boolean(isHeadingOther)}
                    >
                      {user.name} ({user.employeeId})
                      {isHeadingOther
                        ? ` - Head of ${user.managedDepartment?.name}`
                        : ""}
                    </option>
                  );
                })}
              </select>
              {fieldErrors.departmentHeadId && (
                <p className="text-[11px] text-rose-600 mt-1">
                  {fieldErrors.departmentHeadId}
                </p>
              )}
            </div>

            {/* Designations in this Department Section */}
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-bold text-neutral-900 uppercase tracking-tight flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-neutral-600" />
                  Job Roles / Designations in this Department
                </label>
                <span className="text-[10px] text-neutral-500 font-mono">
                  {formData.designations.length} designation(s) configured
                </span>
              </div>

              {/* Badges of current designations */}
              <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 bg-white rounded-md border border-neutral-200 items-center">
                {formData.designations.length > 0 ? (
                  formData.designations.map((title, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-neutral-100 text-neutral-800 border border-neutral-200"
                    >
                      <span>{title}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDesignation(idx)}
                        className="text-neutral-400 hover:text-rose-600 transition-colors"
                        title="Remove designation"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-neutral-400 italic">
                    No designations added yet. Type a job title below and click Add.
                  </span>
                )}
              </div>

              {/* Add new designation input */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={newDesignationInput}
                  onChange={(e) => setNewDesignationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddDesignation();
                    }
                  }}
                  placeholder="e.g. IT Manager, System Admin, Tech Lead..."
                  className="flex-1 px-3 py-1.5 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837] bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddDesignation}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#006837] text-white hover:bg-[#004D29] rounded-lg transition-colors flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Designation
                </button>
              </div>
              <p className="text-[10px] text-neutral-500">
                These designations will appear in the Employee Onboarding screen and can be mapped in Roles & Access.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Description / Mandate
              </label>
              <textarea
                rows={2}
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Operational scope of this department..."
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg focus:outline-hidden focus:border-[#006837] focus:ring-1 focus:ring-[#006837]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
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
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#006837] hover:bg-[#004D29] rounded-lg shadow-sm transition-all focus:ring-2 focus:ring-[#FFD200] disabled:opacity-50"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingDept ? "Save Changes" : "Create Department"}
              </button>
            </div>
          </form>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={Boolean(deletingDept)}
          onClose={() => setDeletingDept(null)}
          title="Confirm Department Deletion"
          description="This action cannot be undone."
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-xs text-neutral-600">
              Are you sure you want to delete the department{" "}
              <strong className="text-neutral-900 font-semibold">
                "{deletingDept?.name}"
              </strong>
              ?
            </p>

            {deletingDept && deletingDept._count?.users > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  This department currently has {deletingDept._count.users} employee(s) assigned.
                  You must transfer these employees before deleting the department.
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setDeletingDept(null)}
                className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteDepartment}
                disabled={isPending || (deletingDept ? deletingDept._count?.users > 0 : false)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-all disabled:opacity-50"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Delete Department
              </button>
            </div>
          </div>
        </Modal>
      </div>
      );
}
