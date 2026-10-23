import { redirect } from "next/navigation";

export default function AssetAssignmentsRedirect() {
  redirect("/assets/register?tab=assignments");
}
