import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel, UserStatus } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ReportsClient } from "@/app/admin/reports/reports-client";
import { getPayrollReportData } from "@/actions/reports";

export const metadata = {
  title: "Attendance & Payroll Reports | RupeeApex HRMS",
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

  // Fetch filter options: departments, employees, clusters, branches, products
  const [departments, employees, products, clusters, branches] = await Promise.all([
    prisma.department.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        ...(roleLevel === RoleLevel.CLUSTER_MANAGER && session.user.clusterId
          ? { branch: { clusterId: session.user.clusterId } }
          : {}),
      },
      select: {
        id: true,
        employeeId: true,
        name: true,
        departmentId: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    roleLevel === RoleLevel.SUPER_ADMIN
      ? prisma.cluster.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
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

  // Initial report load for current month
  const initialData = await getPayrollReportData({
    datePreset: "This Month",
    clusterId: roleLevel === RoleLevel.CLUSTER_MANAGER ? (session.user.clusterId || undefined) : undefined,
  });

  return (
    <AppShell user={session.user}>
      <ReportsClient
        user={session.user}
        departments={departments}
        employees={employees}
        clusters={clusters}
        branches={branches}
        products={products}
        initialRows={initialData.rows || []}
        initialSummary={initialData.summary}
      />
    </AppShell>
  );
}
