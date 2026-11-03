"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Mail, Phone, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "@/components/ui/toast";
import {
  createSecondarySuperAdminAction,
  toggleSecondarySuperAdminStatusAction,
} from "@/actions/super-admin";
import { SuperAdminStatusSummary } from "@/lib/initialization";
import { UserStatus } from "@prisma/client";

interface SuperAdminManagementProps {
  summary: SuperAdminStatusSummary;
  isPrimarySuperAdmin: boolean;
}

export function SuperAdminManagement({
  summary,
  isPrimarySuperAdmin,
}: SuperAdminManagementProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await createSecondarySuperAdminAction(formData);
      if (!result.success) {
        setErrorMessage(result.error || "Failed to create account.");
        setFieldErrors(result.fieldErrors || {});
        return;
      }

      toast.success(`Secondary Super Admin created: ${result.data?.email}`);
      setFormData({
        name: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
      });
      router.refresh();
    });
  };

  const handleStatusChange = (userId: string, currentStatus: UserStatus) => {
    const newStatus =
      currentStatus === UserStatus.ACTIVE
        ? UserStatus.INACTIVE
        : UserStatus.ACTIVE;
    const verb = newStatus === UserStatus.ACTIVE ? "activate" : "deactivate";

    if (!confirm(`Are you sure you want to ${verb} this Secondary Super Admin?`)) {
      return;
    }

    startTransition(async () => {
      const result = await toggleSecondarySuperAdminStatusAction(userId, newStatus);
      if (result.success) {
        toast.success(`Secondary Super Admin ${verb}d.`);
        router.refresh();
      } else {
        toast.error(result.error || `Failed to ${verb} account.`);
      }
    });
  };

  const accountCard = (
    label: string,
    account: NonNullable<SuperAdminStatusSummary["primarySuperAdmin"]> | null,
    isSecondary = false
  ) => {
    if (!account) {
      return (
        <div className="p-4 text-sm text-neutral-500">
          No {label.toLowerCase()} account is recorded.
        </div>
      );
    }

    return (
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-[#006837] text-white flex items-center justify-center font-bold">
            {account.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-neutral-900">{account.name}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F4ED] text-[#006837]">
                {label.toUpperCase()}
              </span>
              <span className="text-[10px] font-bold text-neutral-600">{account.status}</span>
            </div>
            <div className="flex items-center gap-4 text-xs text-neutral-500 mt-1 flex-wrap">
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> {account.email}
              </span>
              <span>ID: {account.employeeId}</span>
              {account.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" /> {account.phone}
                </span>
              )}
            </div>
          </div>
        </div>
        {isSecondary && isPrimarySuperAdmin && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleStatusChange(account.id, account.status)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border border-neutral-300 hover:bg-neutral-50 disabled:opacity-60"
          >
            {account.status !== UserStatus.INACTIVE ? "Deactivate" : "Activate"}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-neutral-200 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-neutral-500">Active Super Admin Accounts</p>
            <p className="text-2xl font-bold text-neutral-900 mt-1">
              {summary.activeCount} <span className="text-sm text-neutral-500">/ {summary.maxAllowed}</span>
            </p>
          </div>
          <ShieldCheck className="w-6 h-6 text-[#006837]" />
        </div>
        <p className="text-[11px] text-neutral-500 mt-1">
          Two active Super Admin accounts maximum across RupeeApex.
        </p>
      </div>

      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <header className="p-4 border-b border-neutral-200 bg-neutral-50">
          <h2 className="text-sm font-bold text-neutral-900">Super Admin Accounts</h2>
          <p className="text-xs text-neutral-500 mt-1">
            Primary identity is immutable through employee management. Provisioning is restricted to the Primary Super Admin.
          </p>
        </header>
        <div className="divide-y divide-neutral-200">
          {accountCard("Primary Super Admin", summary.primarySuperAdmin)}
          {accountCard("Secondary Super Admin", summary.secondarySuperAdmin, true)}
        </div>
      </section>

      {isPrimarySuperAdmin && summary.canCreateSecondary && (
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <header className="p-4 border-b border-neutral-200 bg-neutral-50">
            <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#006837]" />
              Create Secondary Super Admin
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              The account is created immediately and can sign in with these credentials.
            </p>
          </header>
          <form onSubmit={handleCreate} className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {errorMessage && (
              <div className="sm:col-span-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}
            {([
              ["name", "Full Name", "text"],
              ["email", "Official Email Address", "email"],
              ["phone", "Mobile Number", "tel"],
              ["password", "Password", "password"],
              ["confirmPassword", "Confirm Password", "password"],
            ] as const).map(([field, label, type]) => (
              <label key={field} className="block text-xs font-semibold text-neutral-700">
                {label}
                <input
                  type={type}
                  autoComplete={field === "email" ? "email" : field.includes("Password") || field === "password" ? "new-password" : undefined}
                  value={formData[field]}
                  onChange={(event) => updateField(field, event.target.value)}
                  required
                  disabled={isPending}
                  className="w-full h-9 px-3 mt-1 text-xs border border-neutral-200 rounded-lg"
                />
                {fieldErrors[field] && (
                  <span className="text-red-600 font-normal">{fieldErrors[field]}</span>
                )}
              </label>
            ))}
            <p className="sm:col-span-2 text-[11px] text-neutral-500">
              Use at least 8 characters with uppercase, lowercase, a number, and a special character.
            </p>
            <button
              type="submit"
              disabled={isPending}
              className="sm:col-span-2 h-10 px-4 bg-[#006837] hover:bg-[#004D29] text-white rounded-lg text-xs font-bold disabled:opacity-60"
            >
              {isPending ? "Creating account..." : "Create Secondary Super Admin"}
            </button>
          </form>
        </section>
      )}

      {!summary.canCreateSecondary && isPrimarySuperAdmin && (
        <p className="text-xs text-neutral-500">
          The Secondary Super Admin cannot be created until an active account slot is available.
        </p>
      )}
    </div>
  );
}
