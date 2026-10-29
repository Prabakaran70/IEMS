"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Laptop,
  Boxes,
  PackageCheck,
  ArrowLeftRight,
  UserCheck,
  Wrench,
  AlertTriangle,
  BarChart3,
  Sliders,
} from "lucide-react";

import { useSession } from "next-auth/react";
import {
  canViewITAssets,
  canAccessStockInventory,
  canAccessAssetReports,
} from "@/lib/rbac";

interface AssetNavTabsProps {
  alertsCount?: number;
  lowStockCount?: number;
}

export function AssetNavTabs({ alertsCount, lowStockCount }: AssetNavTabsProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user;

  const tabs = [
    {
      name: "Dashboard",
      href: "/assets",
      icon: LayoutDashboard,
      badge: alertsCount && alertsCount > 0 ? `${alertsCount} Alert${alertsCount > 1 ? "s" : ""}` : null,
      badgeColor: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
      match: (p: string) => p === "/assets",
      visible: true,
    },
    {
      name: "Assets",
      href: "/assets/register",
      icon: Laptop,
      badge: null,
      match: (p: string) =>
        p.startsWith("/assets/register") ||
        p.startsWith("/assets/assignments") ||
        p.startsWith("/assets/maintenance"),
      visible: !user || user.roleLevel === "SUPER_ADMIN" || canViewITAssets(user as any),
    },
    {
      name: "Inventory",
      href: "/assets/inventory",
      icon: Boxes,
      badge: lowStockCount && lowStockCount > 0 ? `${lowStockCount} Low` : null,
      badgeColor: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
      match: (p: string) =>
        p.startsWith("/assets/inventory") ||
        p.startsWith("/assets/stock") ||
        p.startsWith("/assets/receipts") ||
        p.startsWith("/assets/movements"),
      visible: !user || user.roleLevel === "SUPER_ADMIN" || canAccessStockInventory(user as any),
    },
    {
      name: "Reports & Audit",
      href: "/assets/reports",
      icon: BarChart3,
      badge: null,
      match: (p: string) => p.startsWith("/assets/reports"),
      visible: !user || user.roleLevel === "SUPER_ADMIN" || canAccessAssetReports(user as any),
    },
  ];

  const visibleTabs = tabs.filter((t) => t.visible);

  return (
    <div className="bg-white border-b border-[#E5E7EB] px-4 md:px-6 sticky top-0 z-20 shadow-2xs">
      <div className="flex items-center gap-1 overflow-x-auto py-2.5 scrollbar-none">
        {visibleTabs.map((tab) => {
          const isActive = tab.match(pathname);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all shrink-0 ${
                isActive
                  ? "bg-[#E8F4ED] text-[#006837] border border-[#A9D8BC] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111827] hover:bg-[#F7F8FA] border border-transparent"
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 ${
                  isActive ? "text-[#006837]" : "text-[#6B7280]"
                }`}
              />
              <span>{tab.name}</span>
              {tab.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold border ${
                    tab.badgeColor || "bg-[#E8F4ED] text-[#006837] border-[#A9D8BC]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
