import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkApplicationInitialized } from "@/lib/initialization";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const isInitialized = await checkApplicationInitialized();
  if (!isInitialized) {
    redirect("/setup");
  }

  const session = await getServerSession(authOptions);

  if (session?.user) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}
