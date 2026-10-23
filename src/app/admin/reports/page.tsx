import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ReportsClient } from "@/app/admin/reports/reports-client";
import { getPayrollReportData } from "@/actions/reports";

export const metadata = {
  title: "Master Payroll & Attendance Reports | RupeeApex HRMS",
};

export default async function AdminReportsPage() {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    redirect("/login");
  }

  // Only Super Admins and Cluster Managers can access master reports
  const { roleLevel } = session.user;
  if (roleLevel !== RoleLevel.SUPER_ADMIN && roleLevel !== RoleLevel.CLUSTER_MANAGER) {
    redirect("/dashboard");
  }

  // Fetch filter options based on role
  let clusters: { id: string; name: string }[] = [];
  let branches: { id: string; name: string; code: string; clusterId: string | null }[] = [];
  let products: { id: string; name: string }[] = [];

  const [productsData, clustersData, branchesData] = await Promise.all([
    prisma.product.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    roleLevel === RoleLevel.SUPER_ADMIN
      ? prisma.cluster.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })
      : session.user.clusterId
      ? prisma.cluster.findMany({
          where: { id: session.user.clusterId },
          select: { id: true, name: true },
        })
      : [],
    roleLevel === RoleLevel.SUPER_ADMIN
      ? prisma.branch.findMany({
          select: { id: true, name: true, code: true, clusterId: true },
          orderBy: { name: "asc" },
        })
      : session.user.clusterId
      ? prisma.branch.findMany({
          where: { clusterId: session.user.clusterId },
          select: { id: true, name: true, code: true, clusterId: true },
          orderBy: { name: "asc" },
        })
      : [],
  ]);

  products = productsData;
  clusters = clustersData;
  branches = branchesData;

  // Initial report load for current month
  const initialData = await getPayrollReportData({
    clusterId: roleLevel === RoleLevel.CLUSTER_MANAGER ? (session.user.clusterId || undefined) : undefined,
  });

  return (
    <AppShell user={session.user}>
      <ReportsClient
        user={session.user}
        clusters={clusters}
        branches={branches}
        products={products}
        initialRows={initialData.rows || []}
      />
    </AppShell>
  );
}
