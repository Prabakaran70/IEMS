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

export default async function AdminSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Super Admin governance only
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const leaveSettings = await getOrCreateLeaveSettings();
  const superAdminSummary = await getSuperAdminStatusSummary();

  return (
    <AppShell user={session.user}>
      <SettingsClient
        initialSettings={leaveSettings}
        superAdminSummary={superAdminSummary}
        isPrimarySuperAdmin={Boolean(session.user.isPrimarySuperAdmin)}
        view="super-admin"
      />
    </AppShell>
  );
}
