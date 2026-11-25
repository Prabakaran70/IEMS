import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUserRole } from "@/lib/rbac";
import { AppShell } from "@/components/layout/app-shell";
import { SuperAdminDashboard } from "@/components/dashboards/super-admin-dashboard";
import { ClusterManagerDashboard } from "@/components/dashboards/cluster-manager-dashboard";
import { BranchManagerDashboard } from "@/components/dashboards/branch-manager-dashboard";
import { DepartmentManagerDashboard } from "@/components/dashboards/department-manager-dashboard";
import { StaffDashboard } from "@/components/dashboards/staff-dashboard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Operational Dashboard | RupeeApex HRMS",
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const role = session.user.roleLevel;
  const user = session.user;

  // 1. Super Admin Dashboard (Company-wide metrics & cluster tables)
  if (role === "SUPER_ADMIN") {
    return (
      <AppShell user={user}>
        <SuperAdminDashboard user={user} />
      </AppShell>
    );
  }

  // 2. Cluster Manager Dashboard (Regional multi-branch matrix)
  if (role === "CLUSTER_MANAGER") {
    return (
      <AppShell user={user}>
        <ClusterManagerDashboard clusterId={user.clusterId} user={user} />
      </AppShell>
    );
  }

  // 3. Branch Manager Dashboard
  const isBranchManager =
    role === "BRANCH_MANAGER" ||
    (user.designationTitle || "").toLowerCase().includes("branch manager") ||
    Boolean(
      await prisma.branch.findFirst({
        where: { branchManagerId: user.id },
        select: { id: true },
      })
    );

  if (isBranchManager) {
    return (
      <AppShell user={user}>
        <BranchManagerDashboard branchId={user.branchId} user={user} />
      </AppShell>
    );
  }

  // 4. Department Manager / Department Head Dashboard
  let departmentIdForManager: string | null = null;
  const deptHeaded = await prisma.department.findFirst({
    where: { departmentHeadId: user.id },
    select: { id: true },
  });

  if (deptHeaded) {
    departmentIdForManager = deptHeaded.id;
  } else if (user.departmentId) {
    const designationLower = (user.designationTitle || "").toLowerCase();
    const roleNameLower = (user.appRole?.name || "").toLowerCase();
    const functionalRole = getUserRole(user);
    const isManagerLike =
      designationLower.includes("manager") ||
      designationLower.includes("head") ||
      designationLower.includes("lead") ||
      roleNameLower.includes("head") ||
      roleNameLower.includes("manager") ||
      functionalRole === "HR_MANAGER" ||
      functionalRole === "IT_MANAGER" ||
      functionalRole === "OPERATIONS_MANAGER" ||
      functionalRole === "ADMIN_MANAGER";

    if (isManagerLike) {
      departmentIdForManager = user.departmentId;
    }
  }

  if (departmentIdForManager) {
    return (
      <AppShell user={user}>
        <DepartmentManagerDashboard departmentId={departmentIdForManager} user={user} />
      </AppShell>
    );
  }

  // 5. Default Staff Dashboard Terminal (Individual punch in/out & personal records)
  return (
    <AppShell user={user}>
      <StaffDashboard user={user} />
    </AppShell>
  );
}
