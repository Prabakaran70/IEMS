import { redirect } from "next/navigation";

export default function AssetMovementsRedirect() {
  redirect("/assets/inventory?tab=movements");
}
