"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StockInventoryClient } from "./stock-inventory-client";
import { StockReceiptsClient } from "./stock-receipts-client";
import { AssetAssignmentsClient } from "./assignments-client";
import { StockMovementsClient } from "./stock-movements-client";

export type InventoryTab = "stock" | "receipts" | "issue-return" | "movements";

interface Props {
  stockItems: any[];
  branches: { id: string; name: string; code: string }[];
  initialReceipts: any[];
  stockReceiptItems: any[];
  initialStockIssues: any[];
  users: {
    id: string;
    name: string;
    employeeId: string;
    department: { name: string } | null;
  }[];
  initialMovements: any[];
  user: {
    id: string;
    name?: string | null;
    roleLevel: string;
  };
}

export function UnifiedInventoryClient({
  stockItems,
  branches,
  initialReceipts,
  stockReceiptItems,
  initialStockIssues,
  users,
  initialMovements,
  user,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as InventoryTab | null;

  const [activeTab, setActiveTab] = useState<InventoryTab>(() => {
    if (
      tabParam === "receipts" ||
      tabParam === "issue-return" ||
      tabParam === "movements"
    ) {
      return tabParam;
    }
    return "stock";
  });

  useEffect(() => {
    if (
      tabParam &&
      (tabParam === "stock" ||
        tabParam === "receipts" ||
        tabParam === "issue-return" ||
        tabParam === "movements")
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const availableStockItemsForIssue = stockItems
    .filter((i) => i.status === "ACTIVE" && i.availableQuantity > 0)
    .map((i) => ({
      id: i.id,
      name: i.name,
      sku: i.sku,
      availableQuantity: i.availableQuantity,
      uom: i.uom,
    }));

  return (
    <div className="w-full">
      {activeTab === "stock" && (
        <StockInventoryClient
          initialItems={stockItems}
          branches={branches}
          user={user}
          hideNavTabs={true}
        />
      )}

      {activeTab === "receipts" && (
        <StockReceiptsClient
          initialReceipts={initialReceipts}
          stockItems={stockReceiptItems}
          user={user}
          hideNavTabs={true}
        />
      )}

      {activeTab === "issue-return" && (
        <AssetAssignmentsClient
          initialAllocations={[]}
          initialStockIssues={initialStockIssues}
          users={users}
          availableAssets={[]}
          availableStockItems={availableStockItemsForIssue}
          currentUser={user}
          hideNavTabs={true}
          onlyMode="CONSUMABLES"
          defaultTab="CONSUMABLES"
        />
      )}

      {activeTab === "movements" && (
        <StockMovementsClient
          initialMovements={initialMovements}
          user={user}
          hideNavTabs={true}
        />
      )}
    </div>
  );
}
