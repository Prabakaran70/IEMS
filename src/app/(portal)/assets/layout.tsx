import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canAccessAssetModule } from "@/lib/rbac";

export default async function AssetsSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // Administration Manager and Operation Manager must not have access to IT Asset Management
  if (!canAccessAssetModule(session.user)) {
    redirect("/dashboard");
  }

  return <>{children}</>;
}
