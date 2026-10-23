import { redirect } from "next/navigation";

export default function AssetMaintenanceRedirect() {
  redirect("/assets/register?tab=maintenance");
}
