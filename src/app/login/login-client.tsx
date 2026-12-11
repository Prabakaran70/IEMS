"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { PwaInstallButton, usePwa } from "@/components/pwa/pwa-provider";

export function LoginClient() {
  const { isStandalone } = usePwa();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const setupSuccess = searchParams.get("setup") === "success";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) {
      setErrorMessage("Please enter your email or employee ID and password.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await signIn("credentials", {
        redirect: false,
        identifier: identifier.trim(),
        password,
      });

      if (res?.error) {
        setErrorMessage(res.error || "Invalid login credentials. Please try again.");
        setIsLoading(false);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setErrorMessage("An unexpected network error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#F7F8FA] flex flex-col justify-center items-center p-4 antialiased">
      {/* Rupeeapex Brand Header & Authentic Logo */}
      <div className="mb-6 text-center max-w-sm">
        <div className="flex justify-center mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/rupeeapex-logo.png"
            alt="RupeeApex - Groups Of Companies"
            className="h-16 sm:h-18 w-auto object-contain"
            loading="eager"
          />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837] text-xs font-semibold shadow-2xs mb-1">
          <Building2 className="w-3.5 h-3.5 text-[#006837]" />
          <span>
            {isStandalone
              ? "Welcome to RupeeApex Groups Of Companies"
              : "Integrated Enterprise Management System"}
          </span>
        </div>
        <p className="text-xs text-[#6B7280]">
          Sign in to access your enterprise workspace.
        </p>
      </div>

      {/* Main Authentication Card */}
      <div className="w-full max-w-[420px] bg-white border border-[#E5E7EB] rounded-xl shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="p-5 border-b border-[#E5E7EB] bg-[#F7F8FA]">
          <h1 className="text-base font-bold tracking-tight text-[#111827]">
            Sign In
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Enter your official email or employee ID to continue
          </p>
        </div>

        {/* Card Body / Form */}
        <div className="p-5">
          {setupSuccess && (
            <div className="mb-4 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#166534] mt-0.5" />
              <div>
                <p className="font-bold">Enterprise Setup Complete!</p>
                <p className="text-[11px] mt-0.5">
                  Your Primary Super Admin account has been provisioned. Please sign in with your credentials.
                </p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626] mt-0.5" />
              <div className="leading-tight">{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-semibold text-[#111827] mb-1"
              >
                Email or Employee ID
              </label>
              <div className="relative">
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your official email or employee ID"
                  required
                  disabled={isLoading}
                  className="w-full h-10 px-3 pl-9 bg-white border border-[#E5E7EB] rounded-lg text-xs text-[#111827] placeholder-[#6B7280]/60 focus:outline-hidden focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837] transition-all"
                />
                <User className="w-4 h-4 text-[#6B7280] absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-[#111827]"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => setCapsLockActive(e.getModifierState("CapsLock"))}
                  onKeyUp={(e) => setCapsLockActive(e.getModifierState("CapsLock"))}
                  placeholder="Enter your password"
                  required
                  disabled={isLoading}
                  className="w-full h-10 px-3 pl-9 pr-10 bg-white border border-[#E5E7EB] rounded-lg text-xs text-[#111827] placeholder-[#6B7280]/60 focus:outline-hidden focus:ring-2 focus:ring-[#006837]/20 focus:border-[#006837] transition-all font-mono"
                />
                <Lock className="w-4 h-4 text-[#6B7280] absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-3 text-[#6B7280] hover:text-[#111827] transition-colors p-0.5 rounded focus:outline-hidden focus:ring-1 focus:ring-[#006837] cursor-pointer"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {capsLockActive && (
                <p className="text-[11px] text-amber-600 font-medium mt-1 flex items-center gap-1">
                  <span>⚠️</span> Caps Lock is ON
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 bg-[#006837] hover:bg-[#004D29] active:bg-[#003B1F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shadow-xs focus:ring-2 focus:ring-[#FFD200]"
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#FFD200]" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Footer Info */}
        <div className="mt-5 text-center text-xs text-[#6B7280] flex flex-col items-center gap-3">
          <PwaInstallButton variant="header" />
          <span>
            RupeeApex (Groups Of Companies) &bull; Integrated Enterprise Management System &bull; Version 1.0.0
          </span>
        </div>
      </div>
      );
}
