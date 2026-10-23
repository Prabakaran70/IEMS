import { prisma } from "../src/lib/prisma";
import {
  getITAssetStockDashboardMetricsAction,
  createAssetAction,
  updateAssetAction,
  createStockItemAction,
  createStockReceiptAction,
  confirmStockReceiptAction,
  assignAssetAction,
  returnAssetRecordAction,
  issueStockConsumableAction,
  returnStockConsumableAction,
  createMaintenanceAction,
  updateMaintenanceStatusAction,
  scanAndGenerateAlertsAction,
  resolveAlertAction,
  getAuditLogsAction,
} from "../src/actions/stock-management";
import { AssetCategory, AssetStatus, AssetLocationType } from "@prisma/client";

async function runAutomationTests() {
  console.log("============================================================");
  console.log("IT ASSET MANAGEMENT 4-PAGE & AUTOMATION WORKFLOW TEST SUITE");
  console.log("============================================================");

  // Set test user
  const admin = await prisma.user.findFirst({ where: { status: "ACTIVE" } });
  if (!admin) throw new Error("No active user found in DB");
  process.env.TEST_USER_ID = admin.id;

  const employee = await prisma.user.findFirst({
    where: { status: "ACTIVE", id: { not: admin.id } },
  }) || admin;

  console.log(`Using Admin: ${admin.name} (${admin.id})`);
  console.log(`Using Employee: ${employee.name} (${employee.id})\n`);

  // ------------------------------------------------------------
  // WORKFLOW A: New Equipment / Stock Received
  // ------------------------------------------------------------
  console.log("▶ [WORKFLOW A] Testing Inward Stock Receipt Automation...");

  // 1. Create a dedicated test stock item
  const testSku = `TEST-ITEM-${Date.now()}`;
  const createItemRes = await createStockItemAction({
    name: "Automated Workflow Test Item",
    sku: testSku,
    category: "PERIPHERALS",
    uom: "PCS",
    initialStock: 2,
    minimumStock: 5,
    reorderLevel: 10,
    storageLocation: "Shelf T-1",
  });
  if (!createItemRes.success || !createItemRes.data) {
    throw new Error(`Failed to create test stock item: ${createItemRes.error}`);
  }
  const stockItemId = createItemRes.data.id;
  console.log(`✓ Created stock item with ID ${stockItemId}, SKU: ${testSku}`);

  // Initial balance
  const initialItem = await prisma.stockItem.findUnique({ where: { id: stockItemId } });
  const startAvailable = initialItem!.availableQuantity;

  // 2. Create Stock Receipt
  const receiptRes = await createStockReceiptAction({
    vendor: "Apex Electronics Supplies",
    purchaseOrderRef: "PO-TEST-001",
    invoiceNumber: "INV-TEST-001",
    storageLocation: "Warehouse Bay 3",
    receivedCondition: "EXCELLENT",
    lines: [
      {
        stockItemId,
        quantity: 20,
        unitCost: 150,
        receivedCondition: "GOOD",
      },
      {
        stockItemId,
        quantity: 3,
        unitCost: 150,
        receivedCondition: "DAMAGED", // Should not increase available usable stock
      },
    ],
  });
  if (!receiptRes.success || !receiptRes.data) {
    throw new Error(`Failed to create stock receipt: ${receiptRes.error}`);
  }
  const receiptId = receiptRes.data.receiptId;
  console.log(`✓ Created draft receipt ${receiptRes.data.receiptNumber}`);

  // 3. Confirm Stock Receipt
  const confirmRes = await confirmStockReceiptAction(receiptId);
  if (!confirmRes.success) {
    throw new Error(`Failed to confirm stock receipt: ${confirmRes.error}`);
  }
  console.log("✓ Confirmed stock receipt atomically");

  // Verify stock updated: usable (20) added to available; total 23 added to current
  const updatedItem = await prisma.stockItem.findUnique({ where: { id: stockItemId } });
  if (updatedItem!.availableQuantity !== startAvailable + 20) {
    throw new Error(
      `Usable stock calculation error: Expected ${startAvailable + 20}, got ${updatedItem!.availableQuantity}`
    );
  }
  console.log(`✓ Available stock increased by usable quantity: ${startAvailable} -> ${updatedItem!.availableQuantity}`);

  // Verify movements generated
  const movements = await prisma.stockMovement.findMany({
    where: { referenceId: receiptRes.data.receiptNumber },
  });
  if (movements.length !== 2) {
    throw new Error(`Expected 2 movements for receipt, got ${movements.length}`);
  }
  console.log(`✓ Generated ${movements.length} automatic movement records (RECEIPT & DAMAGE)`);

  // Verify Idempotency: Duplicate confirmation must fail
  const dupConfirmRes = await confirmStockReceiptAction(receiptId);
  if (dupConfirmRes.success) {
    throw new Error("Duplicate confirmation should have been rejected!");
  }
  console.log("✓ Duplicate confirmation properly blocked (idempotency verified)");

  // ------------------------------------------------------------
  // WORKFLOW B: Asset Assigned to an Employee
  // ------------------------------------------------------------
  console.log("\n▶ [WORKFLOW B] Testing Asset Assignment Automation...");

  // 1. Create a dedicated test hardware asset
  const assetSerial = `SN-TEST-${Date.now()}`;
  const createAssetRes = await createAssetAction({
    name: "MacBook Pro Workflow Test",
    category: AssetCategory.LAPTOP,
    brand: "Apple",
    model: "M3 Pro",
    serialNumber: assetSerial,
    purchaseCost: 180000,
    condition: "EXCELLENT",
    status: AssetStatus.AVAILABLE,
    locationType: AssetLocationType.HEAD_OFFICE,
  });
  if (!createAssetRes.success || !createAssetRes.data) {
    throw new Error(`Failed to create test asset: ${createAssetRes.error}`);
  }
  const testAssetId = createAssetRes.data.id;
  const testAssetCode = createAssetRes.data.assetCode;
  console.log(`✓ Created test hardware asset ${testAssetCode} (${testAssetId})`);

  // 2. Assign asset to employee
  const assignRes = await assignAssetAction({
    assetId: testAssetId,
    userId: employee.id,
    conditionOnIssue: "Brand new in box",
    accessories: "96W Charger, USB-C Cable",
    expectedReturnDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    handoverNotes: "Assigned for development work",
  });
  if (!assignRes.success || !assignRes.data) {
    throw new Error(`Failed to assign asset: ${assignRes.error}`);
  }
  const allocationId = assignRes.data.allocationId;
  console.log(`✓ Confirmed assignment allocation ${allocationId}`);

  // 3. Verify asset status became ASSIGNED and linked to employee
  const assignedAsset = await prisma.asset.findUnique({ where: { id: testAssetId } });
  if (assignedAsset!.status !== AssetStatus.ASSIGNED || assignedAsset!.assignedToId !== employee.id) {
    throw new Error(`Asset status or assignment failed: Status is ${assignedAsset!.status}`);
  }
  console.log(`✓ Asset status atomically updated to ASSIGNED and linked to ${employee.name}`);

  // ------------------------------------------------------------
  // WORKFLOW C: Asset Returned for Repair
  // ------------------------------------------------------------
  console.log("\n▶ [WORKFLOW C] Testing Asset Return for Repair Automation...");

  const returnRes = await returnAssetRecordAction({
    allocationId,
    returnDate: new Date().toISOString().split("T")[0],
    conditionOnReturn: "FAIR",
    inspectionNotes: "Trackpad intermittent, needs technical service",
    damageNotes: "Hardware fault reported",
    isRepairRequired: true,
    finalStatus: AssetStatus.UNDER_MAINTENANCE,
  });
  if (!returnRes.success) {
    throw new Error(`Failed to return asset: ${returnRes.error}`);
  }
  console.log("✓ Processed asset return record");

  // Verify asset status became UNDER_MAINTENANCE and unlinked from employee
  const returnedAsset = await prisma.asset.findUnique({ where: { id: testAssetId } });
  if (returnedAsset!.status !== AssetStatus.UNDER_MAINTENANCE || returnedAsset!.assignedToId !== null) {
    throw new Error(`Asset status should be UNDER_MAINTENANCE and unassigned, got ${returnedAsset!.status}`);
  }
  console.log("✓ Asset status atomically updated to UNDER_MAINTENANCE and employee unlinked");

  // Verify automatic maintenance ticket creation
  const autoMnt = await prisma.assetMaintenance.findFirst({
    where: { assetId: testAssetId },
    orderBy: { createdAt: "desc" },
  });
  if (!autoMnt) {
    throw new Error("Automatic maintenance ticket was not created upon return with repair required!");
  }
  console.log(`✓ Automatically created maintenance ticket ${autoMnt.maintenanceCode}`);

  // Complete maintenance ticket and verify restoration to AVAILABLE
  const completeMntRes = await updateMaintenanceStatusAction(autoMnt.id, {
    status: "COMPLETED",
    workPerformed: "Replaced trackpad module and stress tested",
    cost: 4500,
    finalAssetStatus: AssetStatus.AVAILABLE,
  });
  if (!completeMntRes.success) {
    throw new Error(`Failed to complete maintenance: ${completeMntRes.error}`);
  }
  const restoredAsset = await prisma.asset.findUnique({ where: { id: testAssetId } });
  if (restoredAsset!.status !== AssetStatus.AVAILABLE) {
    throw new Error(`Asset should be restored to AVAILABLE, got ${restoredAsset!.status}`);
  }
  console.log("✓ Completed maintenance: asset status atomically restored to AVAILABLE");

  // ------------------------------------------------------------
  // WORKFLOW D: Low Stock Threshold & Alert Synchronization
  // ------------------------------------------------------------
  console.log("\n▶ [WORKFLOW D] Testing Low Stock Alert Automation...");

  // Issue stock until availableQuantity drops below minimumStock (min threshold is 5)
  const currentAvail = updatedItem!.availableQuantity;
  const issueQty = currentAvail - 2; // leaves 2 units, below min 5
  const issueRes = await issueStockConsumableAction({
    stockItemId,
    userId: employee.id,
    quantity: issueQty,
    purpose: "Testing low stock alert trigger",
  });
  if (!issueRes.success) {
    throw new Error(`Failed to issue stock consumable: ${issueRes.error}`);
  }
  console.log(`✓ Issued ${issueQty} units of consumable stock to employee`);

  // Verify low stock alert was automatically generated
  const lowAlert = await prisma.stockAlert.findFirst({
    where: { stockItemId, type: "LOW_STOCK", isResolved: false },
  });
  if (!lowAlert) {
    throw new Error("Expected automatic LOW_STOCK alert, but none was found!");
  }
  console.log(`✓ Automatic LOW_STOCK alert generated: "${lowAlert.title}" (${lowAlert.severity})`);

  // Return consumable units to replenish stock above threshold
  const returnStockRes = await returnStockConsumableAction(
    issueRes.data!.assignmentId,
    10, // returning 10 units -> available becomes 2 + 10 = 12 (above 5)
    "Unused units returned in good condition"
  );
  if (!returnStockRes.success) {
    throw new Error(`Failed to return consumable: ${returnStockRes.error}`);
  }
  console.log("✓ Returned 10 units of consumable stock");

  // Trigger evaluation scan
  await scanAndGenerateAlertsAction();

  // Verify alert auto-resolved
  const resolvedAlert = await prisma.stockAlert.findUnique({ where: { id: lowAlert.id } });
  if (!resolvedAlert!.isResolved) {
    throw new Error("Expected LOW_STOCK alert to be auto-resolved after replenishment!");
  }
  console.log("✓ LOW_STOCK alert automatically resolved upon replenishment above threshold");

  // ------------------------------------------------------------
  // WORKFLOW E: Dashboard Metrics & Real-time Audit Synchronization
  // ------------------------------------------------------------
  console.log("\n▶ [WORKFLOW E] Testing Dashboard Real-time Metrics & Audit...");

  const metrics = await getITAssetStockDashboardMetricsAction();
  if (!metrics.success || !metrics.data) {
    throw new Error(`Failed to fetch dashboard metrics: ${metrics.error}`);
  }

  console.log("Dashboard Live Summary:");
  console.log(`- Total Assets: ${metrics.data.summary.totalAssets}`);
  console.log(`- Available Assets: ${metrics.data.summary.availableAssets}`);
  console.log(`- Assigned Assets: ${metrics.data.summary.assignedAssets}`);
  console.log(`- Under Maintenance: ${metrics.data.summary.maintenanceAssets}`);
  console.log(`- Stock Items: ${metrics.data.summary.totalStockItems}`);
  console.log(`- Stock Units: ${metrics.data.summary.totalStockUnits}`);
  console.log(`- Pending Receipts: ${metrics.data.summary.pendingReceipts}`);
  console.log(`- Overdue Maintenance: ${metrics.data.summary.overdueMaintenance}`);
  console.log(`- Active Alerts: ${metrics.data.activeAlertsCount}`);

  // Verify Audit Logs
  const auditLogs = await getAuditLogsAction({ limit: 5 });
  console.log(`✓ Verified audit logs: ${auditLogs.data?.length} latest log entries retrieved`);

  console.log("\n============================================================");
  console.log("ALL 5 AUTOMATED WORKFLOWS AND 4-PAGE CONSOLIDATION VERIFIED!");
  console.log("============================================================");
}

runAutomationTests()
  .catch((err) => {
    console.error("Test Suite Failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
