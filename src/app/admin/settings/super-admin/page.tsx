import { redirect } from "next/navigation";

export default function SuperAdminRedirectPage() {
  redirect("/admin/settings?tab=super-admin");
}

