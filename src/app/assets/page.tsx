import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { getITAssetStockDashboardMetricsAction } from "@/actions/stock-management";
import { AssetDashboardClient } from "@/components/assets/dashboard-client";

export const metadata = {
  title: "IT Asset & Stock Management Dashboard | Apex HRMS",
};

export default async function ITAssetDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const metricsRes = await getITAssetStockDashboardMetricsAction();

  const emptyData = {
    summary: {
      totalAssets: 0,
      assignedAssets: 0,
      availableAssets: 0,
      maintenanceAssets: 0,
      totalStockItems: 0,
      totalStockUnits: 0,
      lowStockItemsCount: 0,
      damagedOrRetiredAssets: 0,
      pendingReceipts: 0,
      overdueMaintenance: 0,
      outstandingReturns: 0,
    },
    categoryDistribution: [],
    departmentDistribution: [],
    statusDistribution: [],
    lowStockList: [],
    recentAssignments: [],
    recentReceipts: [],
    maintenanceActivities: [],
    recentStockMovements: [],
    activeAlerts: [],
    activeAlertsCount: 0,
  };

  const dashboardData = metricsRes.success && metricsRes.data ? metricsRes.data : emptyData;

  return (
    <AppShell user={session.user}>
      <AssetDashboardClient
        initialData={dashboardData}
        user={session.user}
      />
    </AppShell>
  );
}
