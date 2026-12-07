import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UnifiedInventoryClient } from "@/components/assets/unified-inventory-client";
import { canAccessStockInventory } from "@/lib/rbac";

export const metadata = {
  title: "IT Inventory & Consumables Management | Apex HRMS",
};

export default async function AssetInventoryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  if (!canAccessStockInventory(session.user)) {
    redirect("/assets");
  }

  const [
    stockItems,
    branches,
    receipts,
    stockIssues,
    users,
    movements,
  ] = await Promise.all([
    prisma.stockItem.findMany({
      include: {
        branch: { select: { name: true, code: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.branch.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    prisma.stockReceipt.findMany({
      include: {
        receivedBy: { select: { id: true, name: true, employeeId: true } },
        lines: {
          include: {
            stockItem: { select: { id: true, name: true, sku: true, uom: true } },
          },
        },
      },
      orderBy: { receiptDate: "desc" },
      take: 100,
    }),
    prisma.stockAssignment.findMany({
      include: {
        stockItem: {
          select: {
            id: true,
            name: true,
            sku: true,
            uom: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            employeeId: true,
          },
        },
        issuedBy: { select: { name: true } },
      },
      orderBy: { issuedAt: "desc" },
      take: 100,
    }),
    prisma.user.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        employeeId: true,
        department: { select: { name: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.stockMovement.findMany({
      include: {
        stockItem: {
          select: {
            name: true,
            sku: true,
            uom: true,
            category: true,
          },
        },
        performedBy: {
          select: {
            name: true,
            employeeId: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const activeStockReceiptItems = stockItems
    .filter((item) => item.status === "ACTIVE")
    .map((item) => ({
      id: item.id,
      name: item.name,
      sku: item.sku,
      uom: item.uom,
      purchaseCost: item.purchaseCost,
      storageLocation: item.storageLocation,
    }));

  return (
    <>
      <UnifiedInventoryClient
        stockItems={stockItems}
        branches={branches}
        initialReceipts={receipts}
        stockReceiptItems={activeStockReceiptItems}
        initialStockIssues={stockIssues}
        users={users}
        initialMovements={movements}
        user={session.user}
      />
    </>
  );
}
