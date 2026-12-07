import { redirect } from "next/navigation";

export default function AssetReceiptsRedirect() {
  redirect("/assets/inventory?tab=receipts");
}
