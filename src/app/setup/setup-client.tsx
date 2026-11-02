"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Building2, Lock, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { submitInitialSetupFormAction } from "@/actions/setup";

interface SetupClientProps {
  companyName: string;
}

export function SetupClient({ companyName }: SetupClientProps) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsLoading(true);

    try {
      const result = await submitInitialSetupFormAction(formData);
      if (result.success) {
        router.push("/login?setup=success");
        return;
      }

      setErrorMessage(result.error || "Failed to complete initial setup.");
      setFieldErrors(result.fieldErrors || {});
    } catch {
      setErrorMessage("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  return (
    <main className="min-h-screen w-full bg-[#F7F8FA] flex flex-col justify-center items-center p-4 sm:p-6">
      <header className="mb-6 text-center max-w-lg">
        <div className="flex justify-center mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/rupeeapex-logo.png"
            alt="RupeeApex - Groups Of Companies"
            className="h-16 sm:h-20 w-auto object-contain"
          />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837] text-xs font-semibold mb-2">
          <Building2 className="w-3.5 h-3.5" />
          <span>Single-Company Standalone HRMS</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#111827]">
          {companyName} Initial Setup
        </h1>
        <p className="text-xs text-[#6B7280] mt-1">
          Create the Primary Super Admin account to initialize the application.
        </p>
      </header>

      <section className="w-full max-w-xl bg-white border border-[#E5E7EB] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#E5E7EB] bg-[#F7F8FA]">
          <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#006837]" />
            Primary Super Admin Registration
          </h2>
          <p className="text-[11px] text-[#6B7280] mt-1">
            Account creation is direct; no email verification or invitation is required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-semibold text-neutral-700">
              Full Name
              <div className="relative mt-1">
                <User className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  autoComplete="name"
                  value={formData.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  required
                  disabled={isLoading}
                  className="w-full h-9 px-3 pl-8 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {fieldErrors.name && <span className="text-red-600">{fieldErrors.name}</span>}
            </label>

            <label className="block text-xs font-semibold text-neutral-700">
              Official Email
              <div className="relative mt-1">
                <Mail className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  required
                  disabled={isLoading}
                  className="w-full h-9 px-3 pl-8 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {fieldErrors.email && <span className="text-red-600">{fieldErrors.email}</span>}
            </label>

            <label className="block text-xs font-semibold text-neutral-700 sm:col-span-2">
              Mobile Number
              <div className="relative mt-1">
                <Phone className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="tel"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  required
                  disabled={isLoading}
                  className="w-full h-9 px-3 pl-8 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {fieldErrors.phone && <span className="text-red-600">{fieldErrors.phone}</span>}
            </label>

            <label className="block text-xs font-semibold text-neutral-700">
              Password
              <div className="relative mt-1">
                <Lock className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={(event) => updateField("password", event.target.value)}
                  required
                  disabled={isLoading}
                  className="w-full h-9 px-3 pl-8 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {fieldErrors.password && <span className="text-red-600">{fieldErrors.password}</span>}
            </label>

            <label className="block text-xs font-semibold text-neutral-700">
              Confirm Password
              <div className="relative mt-1">
                <Lock className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2.5" />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={(event) => updateField("confirmPassword", event.target.value)}
                  required
                  disabled={isLoading}
                  className="w-full h-9 px-3 pl-8 text-xs border border-neutral-200 rounded-lg"
                />
              </div>
              {fieldErrors.confirmPassword && (
                <span className="text-red-600">{fieldErrors.confirmPassword}</span>
              )}
            </label>
          </div>

          <p className="text-[11px] text-neutral-500">
            Passwords require at least 8 characters, including uppercase, lowercase, a number, and a special character.
          </p>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-10 bg-[#006837] hover:bg-[#004D29] text-white rounded-lg text-xs font-bold disabled:opacity-60"
          >
            {isLoading ? "Creating Primary Super Admin..." : "Complete Initial Setup"}
          </button>
        </form>
      </section>
    </main>
  );
}
