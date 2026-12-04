import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBranchManagementSession } from "@/lib/action-utils";
import { buildEligibleBranchManagerWhere } from "@/lib/branch-utils";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireBranchManagementSession();

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? "";
    const branchId = searchParams.get("branchId")?.trim() || null;

    const managers = await prisma.user.findMany({
      where: buildEligibleBranchManagerWhere(query, branchId),
      select: {
        id: true,
        name: true,
        employeeId: true,
        email: true,
      },
      orderBy: [{ name: "asc" }, { employeeId: "asc" }],
      take: 25,
    });

    return NextResponse.json(
      { success: true, managers },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load eligible branch managers";
    const status = message.startsWith("Unauthorized") ? 403 : 500;
    return NextResponse.json(
      { success: false, error: message },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
