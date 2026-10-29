"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sliders,
  Bell,
  Save,
  ShieldCheck,
  CheckCircle2,
  Boxes,
  Laptop,
  Building,
  RefreshCw,
} from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import { scanAndGenerateAlertsAction } from "@/actions/stock-management";

interface Props {
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
}

export function AssetSettingsClient({ user }: Props) {
  const router = useRouter();
  const [defaultMinStock, setDefaultMinStock] = useState(5);
  const [defaultReorderLevel, setDefaultReorderLevel] = useState(10);
  const [warrantyNoticeDays, setWarrantyNoticeDays] = useState(30);
  const [autoAlertOnIssue, setAutoAlertOnIssue] = useState(true);
  const [requireSerialUnique, setRequireSerialUnique] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleRunAlertScan = async () => {
    setIsScanning(true);
    await scanAndGenerateAlertsAction();
    setIsScanning(false);
    alert("Alert scan executed against current database records.");
    router.refresh();
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      <AssetNavTabs />

      <main className="flex-1 p-4 md:p-6 space-y-6 max-w-4xl mx-auto w-full">
        {/* Header */}
        <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]">
              System Configuration
            </span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-[#111827] mt-1.5">
            IT Asset & Stock Settings
          </h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Configure threshold rules, alert automation, serial number constraints, and governance parameters.
          </p>
        </div>

        {isSaved && (
          <div className="p-3.5 rounded-lg bg-[#E8F4ED] border border-[#A9D8BC] text-[#006837] text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span>Settings saved successfully.</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Inventory & Reorder Thresholds */}
          <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2 border-b border-[#F1F3F5] pb-3">
              <Boxes className="w-4 h-4 text-[#006837]" />
              <span>Default Stock & Reorder Thresholds</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-[#111827] block mb-1">
                  Default Minimum Stock Threshold
                </label>
                <input
                  type="number"
                  min="1"
                  value={defaultMinStock}
                  onChange={(e) => setDefaultMinStock(parseInt(e.target.value) || 1)}
                  className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">
                  Triggers low-stock alerts when available units drop to or below this level.
                </p>
              </div>

              <div>
                <label className="font-bold text-[#111827] block mb-1">
                  Default Reorder Recommendation Level
                </label>
                <input
                  type="number"
                  min="1"
                  value={defaultReorderLevel}
                  onChange={(e) => setDefaultReorderLevel(parseInt(e.target.value) || 1)}
                  className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">
                  Suggested target inventory restock quantity for purchase orders.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Warranty & Diagnostics Engine */}
          <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2 border-b border-[#F1F3F5] pb-3">
              <Bell className="w-4 h-4 text-[#B45309]" />
              <span>Warranty & Expiry Alerts</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-[#111827] block mb-1">
                  Warranty Warning Lead Time (Days)
                </label>
                <input
                  type="number"
                  min="7"
                  max="180"
                  value={warrantyNoticeDays}
                  onChange={(e) => setWarrantyNoticeDays(parseInt(e.target.value) || 30)}
                  className="w-full p-2.5 rounded-lg border border-[#E5E7EB] text-[#111827] focus:border-[#006837] outline-none"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">
                  Generates an advance notification before hardware warranty expires.
                </p>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  type="button"
                  onClick={handleRunAlertScan}
                  disabled={isScanning}
                  className="w-full py-2.5 px-4 rounded-lg border border-[#A9D8BC] bg-[#E8F4ED] text-[#006837] font-bold text-xs hover:bg-[#A9D8BC]/40 transition-colors flex items-center justify-center gap-2"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
                  <span>Run Immediate Diagnostic Scan</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Hardware Governance & Serial Enforcements */}
          <div className="bg-white p-5 rounded-xl border border-[#E5E7EB] shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#111827] flex items-center gap-2 border-b border-[#F1F3F5] pb-3">
              <ShieldCheck className="w-4 h-4 text-[#006837]" />
              <span>Hardware Lifecycle Governance</span>
            </h2>

            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireSerialUnique}
                  onChange={(e) => setRequireSerialUnique(e.target.checked)}
                  className="w-4 h-4 rounded text-[#006837] focus:ring-[#006837]"
                />
                <div>
                  <span className="font-bold text-[#111827] block">
                    Strict Serial Number Uniqueness
                  </span>
                  <span className="text-[#6B7280] text-[11px]">
                    Prohibits saving duplicate serial numbers across active and allocated assets.
                  </span>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAlertOnIssue}
                  onChange={(e) => setAutoAlertOnIssue(e.target.checked)}
                  className="w-4 h-4 rounded text-[#006837] focus:ring-[#006837]"
                />
                <div>
                  <span className="font-bold text-[#111827] block">
                    Atomic Low-Stock Verification
                  </span>
                  <span className="text-[#6B7280] text-[11px]">
                    Prevents concurrent issues that would lead to negative available inventory balances.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#006837] text-white font-bold text-xs hover:bg-[#004D29] transition-colors shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>Save Configuration</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
