import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { AssetSettingsClient } from "@/components/assets/settings-client";

export const metadata = {
  title: "IT Asset & Stock Settings | Apex HRMS",
};

export default async function AssetSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <AppShell user={session.user}>
      <AssetSettingsClient user={session.user} />
    </AppShell>
  );
}
