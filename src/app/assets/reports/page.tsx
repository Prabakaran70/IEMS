import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import { AssetReportsClient } from "./reports-client";
import { canAccessAssetReports } from "@/lib/rbac";

export const metadata = {
  title: "IT Asset & Stock Management Reports | Apex HRMS",
};

export default async function AssetReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  if (!canAccessAssetReports(session.user)) {
    redirect("/assets");
  }

  const [departments, auditLogs] = await Promise.all([
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.assetAuditLog.findMany({
      include: {
        performedBy: {
          select: { id: true, name: true, employeeId: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <AppShell user={session.user}>
      <AssetReportsClient
        user={session.user}
        departments={departments}
        initialAuditLogs={auditLogs}
      />
    </AppShell>
  );
}
