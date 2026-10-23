import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { SuperAdminDashboard } from "@/components/dashboards/super-admin-dashboard";
import { ClusterManagerDashboard } from "@/components/dashboards/cluster-manager-dashboard";
import { BranchManagerDashboard } from "@/components/dashboards/branch-manager-dashboard";
import { StaffDashboard } from "@/components/dashboards/staff-dashboard";

export const metadata = {
  title: "Operational Dashboard | RupeeApex HRMS",
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const role = session.user.roleLevel;

  return (
    <AppShell user={session.user}>
      {role === "SUPER_ADMIN" && <SuperAdminDashboard user={session.user} />}
      {role === "CLUSTER_MANAGER" && (
        <ClusterManagerDashboard clusterId={session.user.clusterId} user={session.user} />
      )}
      {role === "BRANCH_MANAGER" && (
        <BranchManagerDashboard branchId={session.user.branchId} user={session.user} />
      )}
      {role !== "SUPER_ADMIN" && role !== "CLUSTER_MANAGER" && role !== "BRANCH_MANAGER" && (
        <StaffDashboard user={session.user} />
      )}
    </AppShell>
  );
}
