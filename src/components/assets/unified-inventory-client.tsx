"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Boxes, PackageCheck, UserCheck, ArrowLeftRight } from "lucide-react";
import { AssetNavTabs } from "./asset-nav-tabs";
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

  const handleTabChange = (tab: InventoryTab) => {
    setActiveTab(tab);
    router.replace(`/assets/inventory?tab=${tab}`, { scroll: false });
  };

  const lowStockCount = stockItems.filter(
    (i) => i.availableQuantity <= i.minimumStock
  ).length;

  const pendingReceiptsCount = initialReceipts.filter(
    (r) => r.status === "DRAFT"
  ).length;

  const activeIssuesCount = initialStockIssues.filter(
    (s) => s.status === "ISSUED" || s.status === "PARTIALLY_RETURNED"
  ).length;

  const subTabs = [
    {
      id: "stock" as InventoryTab,
      label: "Stock Inventory",
      icon: Boxes,
      badge: `${stockItems.length} SKUs`,
      highlightBadge: lowStockCount > 0 ? `${lowStockCount} Low` : null,
      description: "Consumables inventory balance, SKU levels, adjustments and write-offs",
    },
    {
      id: "receipts" as InventoryTab,
      label: "Receive Stock",
      icon: PackageCheck,
      badge: `${initialReceipts.length} Inward`,
      highlightBadge: pendingReceiptsCount > 0 ? `${pendingReceiptsCount} Draft` : null,
      description: "Procurement receiving vouchers, PO & invoice tracking, atomic stock updates",
    },
    {
      id: "issue-return" as InventoryTab,
      label: "Issue & Return",
      icon: UserCheck,
      badge: `${activeIssuesCount} Active`,
      description: "Employee stock distribution, available balance verification, and returns",
    },
    {
      id: "movements" as InventoryTab,
      label: "Movement History",
      icon: ArrowLeftRight,
      badge: `${initialMovements.length} Logged`,
      description: "Immutable transaction ledger of every quantity change with audit trail",
    },
  ];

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
    <div className="flex flex-col min-h-screen bg-[#F7F9F8]">
      {/* 4 Main Module Tabs */}
      <AssetNavTabs lowStockCount={lowStockCount} />

      {/* Sub-tab Navigation Banner */}
      <div className="bg-white border-b border-[#E4EAE5] px-4 md:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 p-1 bg-[#F7F9F8] rounded-xl border border-[#E4EAE5]">
            {subTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? "bg-white text-[#087443] shadow-xs border border-[#A6F4C5]"
                      : "text-[#66736A] hover:text-[#17231C] border border-transparent"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-[#087443]" : "text-[#66736A]"}`} />
                  <span>{tab.label}</span>
                  {tab.highlightBadge ? (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[#FEF3F2] text-[#D92D20] border border-[#FECDCA]">
                      {tab.highlightBadge}
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected
                          ? "bg-[#EDF7F0] text-[#087443] border border-[#A6F4C5]"
                          : "bg-[#F0F3F1] text-[#66736A]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="text-right hidden sm:block">
            <span className="text-[11px] font-semibold text-[#66736A]">
              Page 3 of 4: Consumables & Stock Inventory
            </span>
          </div>
        </div>
      </div>

      {/* Sub-tab Views */}
      <div className="flex-1">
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
    </div>
  );
}
