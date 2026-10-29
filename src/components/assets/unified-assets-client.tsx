"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Laptop, UserCheck, Wrench } from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
import { AssetRegisterClient } from "./asset-register-client";
import { AssetAssignmentsClient } from "./assignments-client";
import { AssetMaintenanceClient } from "./maintenance-client";
import { AssetCategory, AssetStatus } from "@prisma/client";

export type AssetTab = "register" | "assignments" | "maintenance";

interface Props {
  initialAssets: any[];
  departments: { id: string; name: string }[];
  branches: { id: string; name: string; code: string }[];
  initialAllocations: any[];
  users: {
    id: string;
    name: string;
    employeeId: string;
    department: { name: string } | null;
  }[];
  availableAssets: {
    id: string;
    assetCode: string;
    name: string;
    category: string;
    serialNumber: string | null;
  }[];
  initialMaintenances: any[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
}

export function UnifiedAssetsClient({
  initialAssets,
  departments,
  branches,
  initialAllocations,
  users,
  availableAssets,
  initialMaintenances,
  user,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as AssetTab | null;
  const actionParam = searchParams.get("action");

  const [activeTab, setActiveTab] = useState<AssetTab>(() => {
    if (tabParam === "assignments" || tabParam === "maintenance") {
      return tabParam;
    }
    return "register";
  });

  useEffect(() => {
    if (tabParam && (tabParam === "register" || tabParam === "assignments" || tabParam === "maintenance")) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (tab: AssetTab) => {
    setActiveTab(tab);
    router.replace(`/assets/register?tab=${tab}`, { scroll: false });
  };

  const activeAllocationsCount = initialAllocations.filter((a) => !a.returnedAt).length;
  const activeMaintenanceCount = initialMaintenances.filter(
    (m) => m.status !== "COMPLETED" && m.status !== "CANCELLED"
  ).length;

  const subTabs = [
    {
      id: "register" as AssetTab,
      label: "Asset Register",
      icon: Laptop,
      badge: `${initialAssets.length} Assets`,
      description: "Hardware equipment registry with specifications & serial numbers",
    },
    {
      id: "assignments" as AssetTab,
      label: "Assignments & Returns",
      icon: UserCheck,
      badge: `${activeAllocationsCount} Active`,
      description: "Employee custody, checkout condition, inspection & return clearance",
    },
    {
      id: "maintenance" as AssetTab,
      label: "Maintenance & Repairs",
      icon: Wrench,
      badge: `${activeMaintenanceCount} Tickets`,
      description: "Service tickets, repair costs, vendor dispatch & restoration",
    },
  ];

  const assetsSummaryForMaintenance = initialAssets.map((a) => ({
    id: a.id,
    assetCode: a.assetCode,
    name: a.name,
    category: a.category,
    status: a.status,
    serialNumber: a.serialNumber,
  }));

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F8FA]">
      {/* 4 Main Module Tabs */}
      <AssetNavTabs />

      {/* Sub-tab Navigation Banner */}
      <div className="bg-white border-b border-[#E5E7EB] px-4 md:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 p-1 bg-[#F7F8FA] rounded-xl border border-[#E5E7EB]">
            {subTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-white text-[#006837] shadow-xs border border-[#A9D8BC]"
                      : "text-[#6B7280] hover:text-[#111827] border border-transparent"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-[#006837]" : "text-[#6B7280]"}`} />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      isSelected
                        ? "bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC]"
                        : "bg-[#F1F3F5] text-[#6B7280]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-right hidden sm:block">
            <span className="text-[11px] font-semibold text-[#6B7280]">
              Page 2 of 4: Assets Management
            </span>
          </div>
        </div>
      </div>

      {/* Sub-tab Views */}
      <div className="flex-1">
        {activeTab === "register" && (
          <AssetRegisterClient
            initialAssets={initialAssets}
            departments={departments}
            branches={branches}
            user={user}
            hideNavTabs={true}
            initialAction={actionParam || undefined}
          />
        )}

        {activeTab === "assignments" && (
          <AssetAssignmentsClient
            initialAllocations={initialAllocations}
            initialStockIssues={[]}
            users={users}
            availableAssets={availableAssets}
            availableStockItems={[]}
            currentUser={user}
            hideNavTabs={true}
            onlyMode="ASSETS"
          />
        )}

        {activeTab === "maintenance" && (
          <AssetMaintenanceClient
            initialMaintenances={initialMaintenances}
            assets={assetsSummaryForMaintenance}
            user={user}
            hideNavTabs={true}
          />
        )}
      </div>
    </div>
  );
}
