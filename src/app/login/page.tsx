import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkApplicationInitialized } from "@/lib/initialization";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign In | RupeeApex HRMS",
};

export default async function LoginPage() {
  // 1. Server-side initialization check:
  // If the application has not been initialized and no Super Admin account exists, display Initial Setup
  const isInitialized = await checkApplicationInitialized();
  if (!isInitialized) {
    redirect("/setup");
  }

  // 2. If user is already authenticated, redirect to dashboard
  const session = await getServerSession(authOptions);
  if (session?.user) {
    redirect("/dashboard");
  }

  return <LoginClient />;
}
