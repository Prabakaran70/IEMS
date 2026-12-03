import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBranchManagementSession } from "@/lib/action-utils";
import { generateNextBranchCode } from "@/lib/branch-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireBranchManagementSession();
    const code = await generateNextBranchCode(prisma);

    return NextResponse.json(
      { success: true, code },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate branch code";
    const status = message.startsWith("Unauthorized") ? 403 : 500;
    return NextResponse.json(
      { success: false, error: message },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
