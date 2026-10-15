import { redirect } from "next/navigation";

export default function BranchApprovalsRedirect() {
  redirect("/on-duty/approvals");
}
