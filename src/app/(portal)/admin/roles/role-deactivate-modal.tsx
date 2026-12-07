"use client";

import React, { useState, useEffect } from "react";
import {
  AlertTriangle,
  Lock,
  Users,
  ShieldAlert,
  Loader2,
  X,
  Info,
} from "lucide-react";
import { RoleWithCount } from "./types";
import { getRoleUsersAction } from "@/actions/roles";

interface RoleDeactivateModalProps {
  role: RoleWithCount | null;
  onClose: () => void;
  onConfirm: () => void;
  isPending: boolean;
}

export function RoleDeactivateModal({
  role,
  onClose,
  onConfirm,
  isPending,
}: RoleDeactivateModalProps) {
  const [assignedUsers, setAssignedUsers] = useState<
    Array<{ id: string; name: string; employeeId: string; email: string }>
  >([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  useEffect(() => {
    if (!role || role._count.users === 0) {
      setAssignedUsers([]);
      return;
    }

    setIsLoadingUsers(true);
    getRoleUsersAction(role.id)
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setAssignedUsers(res.data);
        }
      })
      .finally(() => setIsLoadingUsers(false));
  }, [role]);

  if (!role) return null;

  const isSystemRole = role.isSystem;
  const hasAssignedUsers = role._count.users > 0;
  const isBlocked = isSystemRole || hasAssignedUsers;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-900/50 backdrop-blur-2xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        className="relative w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-xl overflow-hidden z-10 flex flex-col animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-lg ${
                isBlocked
                  ? "bg-amber-100 text-amber-700"
                  : "bg-rose-100 text-rose-700"
              }`}
            >
              {isSystemRole ? (
                <Lock className="w-5 h-5" />
              ) : (
                <ShieldAlert className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900 leading-tight">
                {isBlocked ? "Cannot Deactivate Role" : "Confirm Role Deactivation"}
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">
                Role: <strong>{role.name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-800 p-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-3.5 text-xs">
          {/* Case 1: System Protected Role */}
          {isSystemRole && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5">
              <div className="flex items-center gap-2 text-amber-900 font-bold">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Root Architecture Protected</span>
              </div>
              <p className="text-amber-800 leading-relaxed">
                <strong>"{role.name}"</strong> is a protected system role required for core platform authorization. System roles cannot be deactivated or deleted under company security governance.
              </p>
            </div>
          )}

          {/* Case 2: Role has active assigned users */}
          {!isSystemRole && hasAssignedUsers && (
            <div className="space-y-3">
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5">
                <div className="flex items-center gap-2 text-amber-900 font-bold">
                  <Users className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Active Personnel Conflict ({role._count.users})</span>
                </div>
                <p className="text-amber-800 leading-relaxed">
                  This role is currently assigned to{" "}
                  <strong>{role._count.users} active employee(s)</strong>.
                  To ensure uninterrupted access control and prevent orphaned permissions, you must reassign these employees to another role before deactivating this role.
                </p>
              </div>

              {/* Sample of assigned users */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-neutral-700 block">
                  Assigned Personnel Requiring Reassignment:
                </span>
                {isLoadingUsers ? (
                  <div className="p-3 text-center text-neutral-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#006837]" />
                    <span>Loading employees...</span>
                  </div>
                ) : (
                  <div className="max-h-36 overflow-y-auto border border-neutral-200 rounded-lg divide-y divide-neutral-100 bg-neutral-50/50">
                    {assignedUsers.map((u) => (
                      <div
                        key={u.id}
                        className="px-3 py-1.5 flex items-center justify-between text-[11px]"
                      >
                        <span className="font-medium text-neutral-900">
                          {u.name}
                        </span>
                        <span className="text-neutral-500 font-mono">
                          {u.employeeId}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Case 3: Custom role with 0 users assigned - can be deactivated */}
          {!isBlocked && (
            <div className="space-y-3">
              <p className="text-neutral-600 leading-relaxed">
                Are you sure you want to deactivate and delete the role{" "}
                <strong className="text-neutral-900 font-bold">
                  "{role.name}"
                </strong>
                ?
              </p>
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl flex items-center gap-2 text-neutral-600">
                <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  No employees are currently mapped to this role. Deactivating it is safe.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-200 bg-neutral-50/60 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-200/80 rounded-lg transition-colors"
          >
            {isBlocked ? "Dismiss" : "Cancel"}
          </button>

          {!isBlocked && (
            <button
              type="button"
              onClick={onConfirm}
              disabled={isPending}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-all disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Deactivate Role
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
