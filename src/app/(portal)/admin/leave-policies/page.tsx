import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasLeavePoliciesPermission } from "@/lib/action-utils";
import { getOrCreateLeaveSettings } from "@/lib/leave-settings";
import { SettingsClient } from "../settings/settings-client";

export const metadata = {
  title: "Leave Policies & Quotas | RupeeApex HRMS",
};

export default async function LeavePoliciesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  if (!(await hasLeavePoliciesPermission(session.user.id))) {
    redirect("/dashboard");
  }

  const leaveSettings = await getOrCreateLeaveSettings();

  return (
    <>
      <SettingsClient
        initialSettings={leaveSettings}
        view="leaves"
      />
    </>
  );
}
