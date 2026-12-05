import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UserStatus } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { ReportsClient } from "@/app/admin/reports/reports-client";
import { getPayrollReportData } from "@/actions/reports";
import {
  canExportPayrollReports,
  canViewPayrollReports,
  getPayrollReportUserScope,
} from "@/lib/report-access";

export const metadata = {
  title: "Attendance & Payroll Reports | RupeeApex HRMS",
};

export default async function AdminReportsPage() {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    redirect("/login");
  }

  if (!canViewPayrollReports(session.user)) {
    redirect("/dashboard");
  }
  const userScope = getPayrollReportUserScope(session.user);

  // Fetch filter options only for users in the authorized report scope.
  const employees = await prisma.user.findMany({
    where: {
      status: UserStatus.ACTIVE,
      ...userScope,
    },
    select: {
      id: true,
      employeeId: true,
      name: true,
      departmentId: true,
    },
    orderBy: { name: "asc" },
  });
  const departmentIds = Array.from(
    new Set(employees.map((employee) => employee.departmentId).filter(Boolean))
  ) as string[];
  const departments = await prisma.department.findMany({
    where: { id: { in: departmentIds } },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });

  // Initial report load for current month
  const initialData = await getPayrollReportData({
    datePreset: "This Month",
    clusterId:
      session.user.roleLevel === "CLUSTER_MANAGER"
        ? session.user.clusterId || undefined
        : undefined,
  });

  return (
    <AppShell user={session.user}>
      <ReportsClient
        user={session.user}
        canExport={canExportPayrollReports(session.user)}
        departments={departments}
        employees={employees}
        initialRows={initialData.rows || []}
        initialSummary={initialData.summary}
      />
    </AppShell>
  );
}
