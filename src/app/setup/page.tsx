import { redirect } from "next/navigation";
import { checkApplicationInitialized, getCompanyConfig } from "@/lib/initialization";
import { SetupClient } from "./setup-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "First-Time Enterprise Setup | RupeeApex HRMS",
};

export default async function SetupPage() {
  // Server-side initialization check:
  // If initialization is complete, redirect users away from setup to the normal login page.
  const isInitialized = await checkApplicationInitialized();
  if (isInitialized) {
    redirect("/login");
  }

  const company = await getCompanyConfig();

  return <SetupClient companyName={company.name} />;
}
