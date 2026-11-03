import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { SettingsClient } from "./settings-client";
import { getOrCreateLeaveSettings } from "@/lib/leave-settings";
import { getSuperAdminStatusSummary } from "@/lib/initialization";

export const metadata = {
  title: "System Governance & Settings | RupeeApex HRMS",
};

interface AdminSettingsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function AdminSettingsPage({ searchParams }: AdminSettingsPageProps) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Super Admin governance only
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const { tab } = await searchParams;
  const leaveSettings = await getOrCreateLeaveSettings();
  const superAdminSummary = await getSuperAdminStatusSummary();

  return (
    <AppShell user={session.user}>
      <SettingsClient
        initialSettings={leaveSettings}
        superAdminSummary={superAdminSummary}
        isPrimarySuperAdmin={Boolean(session.user.isPrimarySuperAdmin)}
        initialTab={tab === "super-admin" ? "super-admin" : "leaves"}
      />
    </AppShell>
  );
}
