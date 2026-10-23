import { redirect } from "next/navigation";

export default function AssetStockRedirect() {
  redirect("/assets/inventory?tab=stock");
}
