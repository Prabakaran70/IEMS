"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Sliders,
  Calendar,
  Clock,
  Plus,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  RotateCcw,
  ShieldCheck,
  Building2,
  FileText,
  Save,
  Check,
  ChevronRight,
  Info,
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  updateLeaveSettingAction,
  createLeaveSettingAction,
  deleteLeaveSettingAction,
  resetLeaveSettingsToDefaultAction,
} from "@/actions/settings";
import { LeaveTypeSettingItem } from "@/lib/leave-settings";
import { SuperAdminStatusSummary } from "@/lib/initialization";
import { SuperAdminManagement } from "@/components/settings/super-admin-management";

type SettingsClientProps = {
  initialSettings: LeaveTypeSettingItem[];
} & (
    | {
      view: "super-admin";
      superAdminSummary: SuperAdminStatusSummary;
      isPrimarySuperAdmin: boolean;
    }
    | { view: "leaves" }
  );

const colorBadgeStyles: Record<string, { bg: string; text: string; border: string }> = {
  blue: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  rose: { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  purple: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  amber: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
  cyan: { bg: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200" },
};

export function SettingsClient(props: SettingsClientProps) {
  const { initialSettings, view } = props;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isLeavePoliciesPage = view === "leaves";
  const superAdminProps = props.view === "super-admin" ? props : null;
  const [settings, setSettings] = useState<LeaveTypeSettingItem[]>(initialSettings);

  // Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LeaveTypeSettingItem | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    code: "",
    name: "",
    daysAllowed: 10,
    period: "YEARLY",
    description: "",
    color: "blue",
    isActive: true,
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Local draft of quick-editable days: settingId -> number
  const [quickDays, setQuickDays] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    initialSettings.forEach((s) => {
      map[s.id] = s.daysAllowed;
    });
    return map;
  });

  // Track which rows have modified days
  const hasChanges = (item: LeaveTypeSettingItem) => {
    return quickDays[item.id] !== undefined && quickDays[item.id] !== item.daysAllowed;
  };

  const handleQuickDaysChange = (id: string, delta: number) => {
    setQuickDays((prev) => {
      const current = prev[id] ?? 0;
      const next = Math.max(0, Math.min(365, current + delta));
      return { ...prev, [id]: next };
    });
  };

  const handleQuickSave = (item: LeaveTypeSettingItem) => {
    const newDays = quickDays[item.id];
    if (newDays === undefined || newDays === item.daysAllowed) return;

    startTransition(async () => {
      const res = await updateLeaveSettingAction({
        id: item.id,
        name: item.name,
        daysAllowed: newDays,
        period: item.period,
        description: item.description,
        isActive: item.isActive,
        color: item.color,
      });

      if (res.success && res.data) {
        setSettings((prev) =>
          prev.map((s) => (s.id === item.id ? res.data! : s))
        );
        toast.success(
          `Leave quota for "${item.name}" successfully updated to ${newDays} days.`
        );
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update leave policy.");
      }
    });
  };

  // Open Edit Modal
  const handleOpenEdit = (item: LeaveTypeSettingItem) => {
    setEditingItem({ ...item });
    setFieldErrors({});
    setIsEditModalOpen(true);
  };

  const handleSaveEditModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    setFieldErrors({});

    startTransition(async () => {
      const res = await updateLeaveSettingAction(editingItem);
      if (res.success && res.data) {
        setSettings((prev) =>
          prev.map((s) => (s.id === editingItem.id ? res.data! : s))
        );
        setQuickDays((prev) => ({
          ...prev,
          [editingItem.id]: res.data!.daysAllowed,
        }));
        setIsEditModalOpen(false);
        toast.success(`Leave policy "${res.data.name}" updated successfully.`);
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Handle Create New
  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});

    startTransition(async () => {
      const res = await createLeaveSettingAction(createForm);
      if (res.success && res.data) {
        setSettings((prev) => [...prev, res.data!]);
        setQuickDays((prev) => ({
          ...prev,
          [res.data!.id]: res.data!.daysAllowed,
        }));
        setIsCreateModalOpen(false);
        setCreateForm({
          code: "",
          name: "",
          daysAllowed: 10,
          period: "YEARLY",
          description: "",
          color: "blue",
          isActive: true,
        });
        toast.success(
          `New leave category "${res.data.name}" created with ${res.data.daysAllowed} days allowance.`
        );
        router.refresh();
      } else {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        if (res.error) toast.error(res.error);
      }
    });
  };

  // Handle Delete
  const handleDelete = (item: LeaveTypeSettingItem) => {
    if (
      !confirm(
        `Are you sure you want to remove leave type "${item.name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await deleteLeaveSettingAction(item.id);
      if (res.success) {
        setSettings((prev) => prev.filter((s) => s.id !== item.id));
        toast.success(`Leave category "${item.name}" deleted successfully.`);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete leave setting.");
      }
    });
  };

  // Reset to default
  const handleResetDefaults = () => {
    if (
      !confirm(
        "Reset all leave policies to Corporate Standard defaults? (CL: 12 days, SL: 8 days, EL: 15 days, Short Permission: 2/month)"
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await resetLeaveSettingsToDefaultAction();
      if (res.success && res.data) {
        setSettings(res.data);
        const map: Record<string, number> = {};
        res.data.forEach((s) => {
          map[s.id] = s.daysAllowed;
        });
        setQuickDays(map);
        toast.success(
          "Leave policies successfully reset to Corporate Standard defaults."
        );
        router.refresh();
      } else {
        toast.error(res.error || "Failed to reset leave policies.");
      }
    });
  };

  // Calculated stats
  const totalAnnualDays = settings
    .filter((s) => s.isActive && s.period === "YEARLY")
    .reduce((acc, curr) => acc + (quickDays[curr.id] ?? curr.daysAllowed), 0);

  const activeCount = settings.filter((s) => s.isActive).length;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {superAdminProps && (
        <SuperAdminManagement
          summary={superAdminProps.superAdminSummary}
          isPrimarySuperAdmin={superAdminProps.isPrimarySuperAdmin}
        />
      )}

      {isLeavePoliciesPage && (
        <>
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-neutral-200 gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-neutral-900 font-sans tracking-tight">
                  System Governance & Leave Settings
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-[#E8F4ED] text-[#006837] text-[10px] font-mono font-semibold">
                  Live Quota Sync
                </span>
              </div>
              <p className="text-xs text-neutral-500 font-mono mt-0.5">
                Configure permitted leave categories, annual day quotas, and organizational absence policies
              </p>
            </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
                  title="Reset to default corporate baseline: 12 CL, 8 SL, 15 EL, 2 Short Permission"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Reset Baseline</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Leave Type</span>
                </button>
              </div>
            </div>

            {/* Top Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold block">
                  Configured Categories
                </span>
                <div className="text-2xl font-bold font-mono text-neutral-900">
                  {settings.length}
                </div>
                <p className="text-[10px] text-neutral-400 font-mono">
                  {activeCount} active in portal
                </p>
              </div>

              <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold block">
                  Annual Leave Allowance
                </span>
                <div className="text-2xl font-bold font-mono text-emerald-700">
                  {totalAnnualDays} <span className="text-xs text-neutral-400 font-normal">Days / Year</span>
                </div>
                <p className="text-[10px] text-neutral-400 font-mono">
                  CL + SL + EL combined
                </p>
              </div>

              <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold block">
                  Monthly Permissions
                </span>
                <div className="text-2xl font-bold font-mono text-purple-700">
                  {quickDays[settings.find((s) => s.code === "SHORT_PERMISSION")?.id || ""] ?? 2}{" "}
                  <span className="text-xs text-neutral-400 font-normal">/ month</span>
                </div>
                <p className="text-[10px] text-neutral-400 font-mono">
                  2hr gate permission
                </p>
              </div>

              <div className="bg-white border border-neutral-200 rounded-md p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-neutral-500 font-bold block">
                  Policy Enforcement
                </span>
                <div className="flex items-center gap-1.5 text-sm font-bold font-mono text-[#006837] mt-1">
                  <ShieldCheck className="w-4 h-4 text-[#006837]" />
                  <span>Active Sync</span>
                </div>
                <p className="text-[10px] text-neutral-400 font-mono">
                  All branches auto-updated
                </p>
              </div>
            </div>

            {/* Main Leave Type & Quota Settings Table Card */}
            <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden shadow-xs">
              <div className="px-5 py-3.5 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-neutral-50/50">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900 font-sans">
                    Leave Types & Permitted Days Allocation
                  </h2>
                  <p className="text-xs text-neutral-500 font-mono mt-0.5">
                    Specify how many days employees can take for each leave type. Changes reflect immediately in Leave Application balances.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-neutral-400">
                  Click &plusmn; or enter days &bull; Hit Save
                </span>
              </div>

              <div className="divide-y divide-neutral-200">
                {settings.map((item) => {
                  const currentVal = quickDays[item.id] ?? item.daysAllowed;
                  const changed = hasChanges(item);
                  const style = colorBadgeStyles[item.color || "blue"] || colorBadgeStyles.blue;
                  const isProtected = ["CASUAL", "SICK", "EARNED", "SHORT_PERMISSION"].includes(
                    item.code
                  );

                  return (
                    <div
                      key={item.id}
                      className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${changed ? "bg-amber-50/40" : "hover:bg-neutral-50/60"
                        }`}
                    >
                      {/* Left: Leave Type Info */}
                      <div className="space-y-1.5 md:max-w-md">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-semibold font-mono border ${style.bg} ${style.text} ${style.border}`}
                          >
                            {item.name}
                          </span>
                          <span className="text-[10px] font-mono bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded border border-neutral-200">
                            {item.code}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold ${item.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-neutral-100 text-neutral-500 border border-neutral-200"
                              }`}
                          >
                            {item.isActive ? "Active" : "Disabled"}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 border border-neutral-200">
                            {item.period === "MONTHLY" ? "Monthly Allowance" : "Annual Quota"}
                          </span>
                        </div>

                        <p className="text-xs text-neutral-600 font-sans leading-relaxed">
                          {item.description || "No specific policy guidelines set."}
                        </p>
                      </div>

                      {/* Right: Days Allowed Configuration + Actions */}
                      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        {/* Days Input Widget */}
                        <div className="flex flex-col items-start sm:items-end">
                          <span className="text-[10px] font-mono uppercase text-neutral-500 font-semibold mb-1">
                            Allowed Days ({item.period === "MONTHLY" ? "Per Month" : "Per Year"})
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuickDaysChange(item.id, -1)}
                              className="w-7 h-7 rounded border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 font-mono text-sm flex items-center justify-center transition-colors active:scale-95"
                              title="Decrease 1 day"
                            >
                              -
                            </button>

                            <input
                              type="number"
                              min="0"
                              max="365"
                              value={currentVal}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10);
                                setQuickDays((prev) => ({
                                  ...prev,
                                  [item.id]: isNaN(val) ? 0 : Math.max(0, Math.min(365, val)),
                                }));
                              }}
                              className="w-16 h-7 text-center font-mono font-bold text-sm border border-neutral-300 rounded bg-white text-neutral-900 focus:outline-none focus:ring-1 focus:ring-[#006837]"
                            />

                            <button
                              type="button"
                              onClick={() => handleQuickDaysChange(item.id, 1)}
                              className="w-7 h-7 rounded border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-700 font-mono text-sm flex items-center justify-center transition-colors active:scale-95"
                              title="Increase 1 day"
                            >
                              +
                            </button>

                            {changed && (
                              <button
                                type="button"
                                onClick={() => handleQuickSave(item)}
                                disabled={isPending}
                                className="ml-2 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#006837] hover:bg-[#004D29] text-white text-xs font-semibold font-mono shadow-xs animate-pulse transition-colors"
                                title="Save new quota"
                              >
                                {isPending ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Save className="w-3 h-3" />
                                )}
                                <span>Save</span>
                              </button>
                            )}
                          </div>

                          {changed && (
                            <span className="text-[10px] text-amber-700 font-mono mt-0.5">
                              Original: {item.daysAllowed} days &bull; Unsaved
                            </span>
                          )}
                        </div>

                        {/* Edit / Configure Button */}
                        <div className="flex items-center gap-1 border-l border-neutral-200 pl-3">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                            title="Edit details & description"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {!isProtected && (
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="p-1.5 rounded text-rose-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Delete custom leave type"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Enterprise System Governance Strip (Preserving System Governance details) */}
            <div className="p-5 rounded-lg border border-neutral-200 bg-white space-y-3">
              <div className="flex items-center gap-3 text-neutral-700">
                <div className="p-2 rounded-md bg-neutral-100 border border-neutral-200">
                  <Sliders className="w-5 h-5 text-neutral-600" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-900">
                    System Governance Center & Audit Policy
                  </p>
                  <p className="text-xs text-neutral-500 font-mono mt-0.5">
                    Multi-branch enterprise configuration &bull; Strict role boundaries &bull; Real-time leave routing
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-100 text-xs font-mono text-neutral-600">
                <div className="p-2.5 rounded bg-neutral-50 border border-neutral-100 space-y-1">
                  <span className="text-[10px] text-neutral-400 font-bold uppercase block">
                    Authorization Rule
                  </span>
                  <p className="text-neutral-800 font-medium">
                    Staff &rarr; Branch Manager &rarr; Cluster Manager fallback
                  </p>
                </div>
                <div className="p-2.5 rounded bg-neutral-50 border border-neutral-100 space-y-1">
                  <span className="text-[10px] text-neutral-400 font-bold uppercase block">
                    Quota Enforcement
                  </span>
                  <p className="text-neutral-800 font-medium">
                    Dynamic bounds: Request blocked if exceeding available balance
                  </p>
                </div>
                <div className="p-2.5 rounded bg-neutral-50 border border-neutral-100 space-y-1">
                  <span className="text-[10px] text-neutral-400 font-bold uppercase block">
                    Audit & Logging
                  </span>
                  <p className="text-neutral-800 font-medium">
                    Prisma transactional timestamp &bull; Super Admin override authorized
                  </p>
                </div>
              </div>
            </div>
          </>
      )}

          {/* Edit Leave Policy Modal */}
          {editingItem && (
            <Modal
              isOpen={isEditModalOpen}
              onClose={() => setIsEditModalOpen(false)}
              title={`Configure Leave Policy: ${editingItem.name}`}
              description="Adjust permitted days, renewal interval, and policy rules."
              maxWidth="max-w-lg"
            >
              <form onSubmit={handleSaveEditModal} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Leave Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={editingItem.name}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  {fieldErrors.name && (
                    <p className="text-[11px] text-red-600 mt-1 font-mono">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Permitted Days Allowed <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={editingItem.daysAllowed}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          daysAllowed: parseInt(e.target.value, 10) || 0,
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                      required
                    />
                    {fieldErrors.daysAllowed && (
                      <p className="text-[11px] text-red-600 mt-1 font-mono">
                        {fieldErrors.daysAllowed}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Renewal Period <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={editingItem.period}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, period: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    >
                      <option value="YEARLY">Annual / Yearly Quota</option>
                      <option value="MONTHLY">Monthly Allowance</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Policy Description & Employee Guidelines
                  </label>
                  <textarea
                    rows={3}
                    value={editingItem.description || ""}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, description: e.target.value })
                    }
                    placeholder="Specify purpose, medical certificate conditions, notice periods, etc..."
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Color Tag
                    </label>
                    <select
                      value={editingItem.color || "blue"}
                      onChange={(e) =>
                        setEditingItem({ ...editingItem, color: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    >
                      <option value="blue">Blue (Casual)</option>
                      <option value="rose">Rose (Sick)</option>
                      <option value="emerald">Emerald (Earned)</option>
                      <option value="purple">Purple (Permission)</option>
                      <option value="amber">Amber (Warning / Special)</option>
                      <option value="cyan">Cyan (General)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Category Status
                    </label>
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        type="checkbox"
                        id="isActiveCheck"
                        checked={editingItem.isActive}
                        onChange={(e) =>
                          setEditingItem({ ...editingItem, isActive: e.target.checked })
                        }
                        className="w-4 h-4 rounded text-[#006837] focus:ring-[#006837]"
                      />
                      <label
                        htmlFor="isActiveCheck"
                        className="text-xs font-medium text-neutral-800"
                      >
                        Active in Employee Portal
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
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
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs disabled:opacity-50"
                  >
                    {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save Policy
                  </button>
                </div>
              </form>
            </Modal>
          )}

          {/* Add New Leave Type Modal */}
          <Modal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            title="Add New Leave Category"
            description="Create a dynamic leave category with specified day limits and rules."
            maxWidth="max-w-lg"
          >
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Category Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MATERNITY"
                    value={createForm.code}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, code: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs font-mono uppercase border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  {fieldErrors.code && (
                    <p className="text-[11px] text-red-600 mt-1 font-mono">
                      {fieldErrors.code}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Display Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Maternity Leave (ML)"
                    value={createForm.name}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  {fieldErrors.name && (
                    <p className="text-[11px] text-red-600 mt-1 font-mono">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Permitted Days Allowed <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="365"
                    value={createForm.daysAllowed}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        daysAllowed: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                    required
                  />
                  {fieldErrors.daysAllowed && (
                    <p className="text-[11px] text-red-600 mt-1 font-mono">
                      {fieldErrors.daysAllowed}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Renewal Period <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={createForm.period}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, period: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  >
                    <option value="YEARLY">Annual / Yearly Quota</option>
                    <option value="MONTHLY">Monthly Allowance</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Policy Description & Employee Rules
                </label>
                <textarea
                  rows={3}
                  value={createForm.description}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, description: e.target.value })
                  }
                  placeholder="e.g. Paid leave for eligible female employees as per statutory regulations..."
                  className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Color Tag
                  </label>
                  <select
                    value={createForm.color}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, color: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-900"
                  >
                    <option value="blue">Blue</option>
                    <option value="rose">Rose</option>
                    <option value="emerald">Emerald</option>
                    <option value="purple">Purple</option>
                    <option value="amber">Amber</option>
                    <option value="cyan">Cyan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Category Status
                  </label>
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="checkbox"
                      id="createActiveCheck"
                      checked={createForm.isActive}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, isActive: e.target.checked })
                      }
                      className="w-4 h-4 rounded text-[#006837] focus:ring-[#006837]"
                    />
                    <label
                      htmlFor="createActiveCheck"
                      className="text-xs font-medium text-neutral-800"
                    >
                      Active in Employee Portal
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#006837] text-white hover:bg-[#004D29] text-xs font-semibold shadow-xs disabled:opacity-50"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Leave Policy
                </button>
              </div>
            </form>
          </Modal>
        </div>
      );
}
