import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=================================================");
  console.log("Purging demo data from IT ASSET & STOCK MANAGEMENT module");
  console.log("=================================================\n");

  // 1. Fetch current counts before deletion
  const beforeCounts = {
    stockAlerts: await prisma.stockAlert.count(),
    assetMaintenances: await prisma.assetMaintenance.count(),
    assetAllocations: await prisma.assetAllocation.count(),
    assetMovements: await prisma.assetMovement.count(),
    stockAssignments: await prisma.stockAssignment.count(),
    stockMovements: await prisma.stockMovement.count(),
    stockReceiptLines: await prisma.stockReceiptLine.count(),
    stockReceipts: await prisma.stockReceipt.count(),
    assets: await prisma.asset.count(),
    stockItems: await prisma.stockItem.count(),
    assetTickets: await prisma.assetTicket.count(),
    assetAuditLogs: await prisma.assetAuditLog.count(),
  };

  console.log("Current record counts before deletion:");
  console.table(beforeCounts);

  // 2. Perform sequential deletion adhering strictly to foreign key dependency order
  console.log("\nDeleting records across all IT Asset & Stock Management tables...");

  const deletedStockAlerts = await prisma.stockAlert.deleteMany({});
  console.log(`✓ Deleted ${deletedStockAlerts.count} StockAlert records`);

  const deletedMaintenances = await prisma.assetMaintenance.deleteMany({});
  console.log(`✓ Deleted ${deletedMaintenances.count} AssetMaintenance records`);

  const deletedAllocations = await prisma.assetAllocation.deleteMany({});
  console.log(`✓ Deleted ${deletedAllocations.count} AssetAllocation records`);

  const deletedMovements = await prisma.assetMovement.deleteMany({});
  console.log(`✓ Deleted ${deletedMovements.count} AssetMovement records`);

  const deletedStockAssignments = await prisma.stockAssignment.deleteMany({});
  console.log(`✓ Deleted ${deletedStockAssignments.count} StockAssignment records`);

  const deletedStockMovements = await prisma.stockMovement.deleteMany({});
  console.log(`✓ Deleted ${deletedStockMovements.count} StockMovement records`);

  const deletedReceiptLines = await prisma.stockReceiptLine.deleteMany({});
  console.log(`✓ Deleted ${deletedReceiptLines.count} StockReceiptLine records`);

  const deletedReceipts = await prisma.stockReceipt.deleteMany({});
  console.log(`✓ Deleted ${deletedReceipts.count} StockReceipt records`);

  const deletedAssets = await prisma.asset.deleteMany({});
  console.log(`✓ Deleted ${deletedAssets.count} Asset records`);

  const deletedStockItems = await prisma.stockItem.deleteMany({});
  console.log(`✓ Deleted ${deletedStockItems.count} StockItem records`);

  const deletedAssetTickets = await prisma.assetTicket.deleteMany({});
  console.log(`✓ Deleted ${deletedAssetTickets.count} AssetTicket records`);

  const deletedAuditLogs = await prisma.assetAuditLog.deleteMany({});
  console.log(`✓ Deleted ${deletedAuditLogs.count} AssetAuditLog records`);

  // 3. Verify counts after deletion
  const afterCounts = {
    stockAlerts: await prisma.stockAlert.count(),
    assetMaintenances: await prisma.assetMaintenance.count(),
    assetAllocations: await prisma.assetAllocation.count(),
    assetMovements: await prisma.assetMovement.count(),
    stockAssignments: await prisma.stockAssignment.count(),
    stockMovements: await prisma.stockMovement.count(),
    stockReceiptLines: await prisma.stockReceiptLine.count(),
    stockReceipts: await prisma.stockReceipt.count(),
    assets: await prisma.asset.count(),
    stockItems: await prisma.stockItem.count(),
    assetTickets: await prisma.assetTicket.count(),
    assetAuditLogs: await prisma.assetAuditLog.count(),
  };

  console.log("\nRecord counts after deletion (All should be 0):");
  console.table(afterCounts);

  // 4. Verify core HRMS tables are intact
  const coreHrmsCounts = {
    users: await prisma.user.count(),
    branches: await prisma.branch.count(),
    departments: await prisma.department.count(),
    designations: await prisma.designation.count(),
    appRoles: await prisma.appRole.count(),
    attendances: await prisma.attendance.count(),
    leaveRequests: await prisma.leaveRequest.count(),
    onDutyRequests: await prisma.onDutyRequest.count(),
    officeRequests: await prisma.officeRequest.count(),
  };

  console.log("\nCore HRMS table verification (Must remain intact):");
  console.table(coreHrmsCounts);

  const totalRemaining = Object.values(afterCounts).reduce((a, b) => a + b, 0);
  if (totalRemaining === 0) {
    console.log("\nSUCCESS: All demo data completely removed from IT ASSET & STOCK MANAGEMENT module!");
  } else {
    console.error(`\nWARNING: ${totalRemaining} records still remain in asset/stock tables!`);
    process.exit(1);
  }
}

main()
  .catch((e) => {
    console.error("Failed to clear IT Asset demo data:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
