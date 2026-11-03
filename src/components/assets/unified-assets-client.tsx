"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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

  const assetsSummaryForMaintenance = initialAssets.map((a) => ({
    id: a.id,
    assetCode: a.assetCode,
    name: a.name,
    category: a.category,
    status: a.status,
    serialNumber: a.serialNumber,
  }));

  return (
    <div className="w-full">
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
  );
}
