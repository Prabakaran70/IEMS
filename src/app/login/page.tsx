"use client";

import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Lock,
  User,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  ArrowRight,
  Building2,
} from "lucide-react";

interface DemoAccount {
  role: string;
  badge: string;
  name: string;
  identifier: string;
  scope: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "Super Admin",
    badge: "Admin",
    name: "Marcus Vance",
    identifier: "admin@company.com",
    scope: "HR & Head Office",
  },
  {
    role: "Cluster Manager",
    badge: "Cluster Mgr",
    name: "Eleanor Sterling",
    identifier: "cm.north@company.com",
    scope: "North Metro Cluster",
  },
  {
    role: "Branch Manager",
    badge: "Branch Mgr",
    name: "David Miller",
    identifier: "bm.downtown@company.com",
    scope: "Downtown Branch",
  },
  {
    role: "Branch Staff",
    badge: "Staff",
    name: "Sarah Chen (ABM)",
    identifier: "abm.downtown@company.com",
    scope: "Downtown Branch • Gold Loan",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDemoAccounts, setShowDemoAccounts] = useState(true);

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

  const handleSelectDemo = async (demo: DemoAccount) => {
    setIdentifier(demo.identifier);
    setPassword("Password123!");
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await signIn("credentials", {
        redirect: false,
        identifier: demo.identifier,
        password: "Password123!",
      });

      if (res?.error) {
        setErrorMessage(res.error);
        setIsLoading(false);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setErrorMessage("Could not sign in with selected account.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F7F9F8] flex flex-col justify-center items-center p-4 antialiased">
      {/* RupeeApex Brand Header & Authentic Logo */}
      <div className="mb-6 text-center max-w-sm">
        <div className="flex justify-center mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/rupeeapex-logo.png"
            alt="RupeeApex - Groups Of Companies"
            className="h-16 sm:h-18 w-auto object-contain drop-shadow-2xs"
            loading="eager"
          />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF7F0] border border-[#A6F4C5] text-[#087443] text-xs font-semibold shadow-2xs mb-1">
          <Building2 className="w-3.5 h-3.5 text-[#087443]" />
          <span>Staff & Management Portal</span>
        </div>
        <p className="text-xs text-[#66736A] font-sans">
          Sign in to access your attendance, leaves, and workspace
        </p>
      </div>

      {/* Main Authentication Card */}
      <div className="w-full max-w-[420px] bg-white border border-[#E4EAE5] rounded-xl shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="p-5 border-b border-[#E4EAE5] bg-[#F7F9F8]/80">
          <h1 className="text-base font-bold tracking-tight text-[#17231C]">
            Sign In
          </h1>
          <p className="text-xs text-[#66736A] mt-0.5">
            Enter your official email or employee ID to continue
          </p>
        </div>

        {/* Card Body / Form */}
        <div className="p-5">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-[#D92D20] text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#D92D20] mt-0.5" />
              <div className="leading-tight">{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block text-xs font-semibold text-[#17231C] mb-1"
              >
                Email or Employee ID
              </label>
              <div className="relative">
                <input
                  id="identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. name@company.com or EMP-001"
                  required
                  disabled={isLoading}
                  className="w-full px-3 py-2 pl-9 bg-white border border-[#E4EAE5] rounded-lg text-xs text-[#17231C] placeholder-[#66736A]/60 focus:outline-hidden focus:ring-2 focus:ring-[#087443]/20 focus:border-[#087443] transition-all"
                />
                <User className="w-4 h-4 text-[#66736A] absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-[#17231C]"
                >
                  Password
                </label>
                <span className="text-[11px] text-[#66736A] font-mono">
                  Default: Password123!
                </span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  disabled={isLoading}
                  className="w-full px-3 py-2 pl-9 bg-white border border-[#E4EAE5] rounded-lg text-xs text-[#17231C] placeholder-[#66736A]/60 focus:outline-hidden focus:ring-2 focus:ring-[#087443]/20 focus:border-[#087443] transition-all font-mono"
                />
                <Lock className="w-4 h-4 text-[#66736A] absolute left-2.5 top-2.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 bg-[#087443] hover:bg-[#075B36] active:bg-[#064e2e] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shadow-xs focus:ring-2 focus:ring-[#F5D000]"
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#F5D000]" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Demo Accounts Accordion */}
        <div className="border-t border-[#E4EAE5] bg-[#F7F9F8]/60">
          <button
            type="button"
            onClick={() => setShowDemoAccounts(!showDemoAccounts)}
            className="w-full px-5 py-2.5 flex items-center justify-between text-left text-xs font-medium text-[#17231C] hover:bg-[#EDF7F0]/50 transition-colors"
          >
            <span className="text-xs font-semibold text-[#17231C]">
              Sample Demo Roles (1-Click Login)
            </span>
            {showDemoAccounts ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#66736A]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#66736A]" />
            )}
          </button>

          {showDemoAccounts && (
            <div className="p-3 pt-0 space-y-1.5">
              {DEMO_ACCOUNTS.map((demo) => (
                <div
                  key={demo.identifier}
                  className="p-2.5 rounded-lg border border-[#E4EAE5] bg-white hover:border-[#087443]/40 transition-colors flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#17231C] truncate">
                        {demo.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5] font-semibold">
                        {demo.badge}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#66736A] truncate mt-0.5 font-mono">
                      {demo.identifier}
                    </div>
                    <div className="text-[10px] text-[#66736A]/80 truncate">
                      {demo.scope}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleSelectDemo(demo)}
                    className="shrink-0 px-2.5 py-1 bg-[#087443] hover:bg-[#075B36] text-white rounded-md text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 shadow-2xs"
                  >
                    <span>Login</span>
                    <ArrowRight className="w-2.5 h-2.5 text-[#F5D000]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-5 text-center text-xs text-[#66736A]">
        RupeeApex (Groups Of Companies) &bull; Enterprise HR Portal
      </div>
    </div>
  );
}
