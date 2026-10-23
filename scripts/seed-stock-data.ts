import { prisma } from "../src/lib/prisma";
import { AssetCategory, AssetStatus, AssetLocationType, AssetSource, AssetDeliveryStatus, AssetStockStatus } from "@prisma/client";

async function main() {
  console.log("Seeding realistic IT Asset & Stock Management data...");

  // 1. Get first active user and branch
  const adminUser = await prisma.user.findFirst({
    where: { status: "ACTIVE" },
    include: { branch: true, department: true },
  });

  if (!adminUser) {
    console.error("No active user found to associate seed data with.");
    return;
  }

  const allUsers = await prisma.user.findMany({ where: { status: "ACTIVE" } });
  const branches = await prisma.branch.findMany();
  const branchId = branches[0]?.id || null;
  const departments = await prisma.department.findMany();
  const itDept = departments.find((d) => d.name.toLowerCase().includes("it")) || departments[0];
  const hrDept = departments.find((d) => d.name.toLowerCase().includes("hr")) || departments[1] || departments[0];

  // 2. Clear previous stock items if any, or skip if already seeded
  const existingStockCount = await prisma.stockItem.count();
  let createdStockItems = await prisma.stockItem.findMany();
  
  if (existingStockCount === 0) {
    console.log("Creating Stock Items (Consumables & Bulk items)...");

  const stockItemsData = [
    {
      name: "Cat6 Ethernet LAN Cable 3M",
      sku: "CAB-LAN-001",
      category: "CABLES",
      description: "High performance Cat6 RJ45 patch cable for gigabit LAN connectivity",
      uom: "PCS",
      currentStock: 45,
      reservedQuantity: 0,
      availableQuantity: 45,
      minimumStock: 10,
      reorderLevel: 20,
      maxStock: 100,
      storageLocation: "IT Store Rack A-1",
      vendor: "D-Link India Ltd",
      purchaseCost: 250,
      branchId,
    },
    {
      name: "High-Speed HDMI 2.1 Cable 2M",
      sku: "CAB-HDMI-001",
      category: "CABLES",
      description: "4K/8K 60Hz Ultra HD braided HDMI display cable",
      uom: "PCS",
      currentStock: 30,
      reservedQuantity: 2,
      availableQuantity: 28,
      minimumStock: 10,
      reorderLevel: 15,
      maxStock: 50,
      storageLocation: "IT Store Rack A-2",
      vendor: "AmazonBasics / Cloudtail",
      purchaseCost: 450,
      branchId,
    },
    {
      name: "USB-C Multiport Adapter (HDMI/USB 3.0/PD)",
      sku: "ADP-USBC-001",
      category: "ADAPTERS",
      description: "Aluminum 5-in-1 Type-C hub for MacBook and ThinkPad workstations",
      uom: "PCS",
      currentStock: 12,
      reservedQuantity: 0,
      availableQuantity: 12,
      minimumStock: 5,
      reorderLevel: 10,
      maxStock: 30,
      storageLocation: "IT Store Bin B-1",
      vendor: "Anker Technologies",
      purchaseCost: 1850,
      branchId,
    },
    {
      name: "Logitech MK295 Silent Wireless Combo",
      sku: "PER-KBM-001",
      category: "PERIPHERALS",
      description: "Full-size silent touch keyboard and contoured wireless optical mouse",
      uom: "SET",
      currentStock: 8,
      reservedQuantity: 1,
      availableQuantity: 7,
      minimumStock: 5,
      reorderLevel: 10,
      maxStock: 25,
      storageLocation: "IT Store Rack B-3",
      vendor: "Logitech India",
      purchaseCost: 2200,
      branchId,
    },
    {
      name: "Dell Optical USB Wired Mouse MS116",
      sku: "PER-MOU-001",
      category: "PERIPHERALS",
      description: "1000 DPI USB optical LED mouse with scroll wheel",
      uom: "PCS",
      currentStock: 4, // LOW STOCK TRIGGER (4 <= 10)
      reservedQuantity: 0,
      availableQuantity: 4,
      minimumStock: 10,
      reorderLevel: 15,
      maxStock: 40,
      storageLocation: "IT Store Bin B-2",
      vendor: "Dell India Pvt Ltd",
      purchaseCost: 350,
      branchId,
    },
    {
      name: "Kingston DataTraveler 64GB USB 3.2",
      sku: "STR-USB-001",
      category: "STORAGE",
      description: "High speed USB 3.2 Gen 1 thumb drive with protective cap",
      uom: "PCS",
      currentStock: 25,
      reservedQuantity: 0,
      availableQuantity: 25,
      minimumStock: 8,
      reorderLevel: 12,
      maxStock: 50,
      storageLocation: "IT Store Locker C-1",
      vendor: "Kingston Technology",
      purchaseCost: 550,
      branchId,
    },
    {
      name: "65W USB-C Laptop Power Adapter",
      sku: "PWR-CHG-001",
      category: "POWER",
      description: "Type-C GaN fast wall charger for Lenovo/Dell/HP laptops",
      uom: "PCS",
      currentStock: 3, // LOW STOCK TRIGGER (3 <= 5)
      reservedQuantity: 0,
      availableQuantity: 3,
      minimumStock: 5,
      reorderLevel: 8,
      maxStock: 20,
      storageLocation: "IT Store Rack C-2",
      vendor: "Lenovo India",
      purchaseCost: 2400,
      branchId,
    },
    {
      name: "RJ45 Cat6 Modular Connectors (Box of 100)",
      sku: "CON-RJ45-001",
      category: "CONNECTORS",
      description: "Gold plated 8P8C crimp plugs for UTP solid network cable",
      uom: "BOX",
      currentStock: 15,
      reservedQuantity: 0,
      availableQuantity: 15,
      minimumStock: 3,
      reorderLevel: 5,
      maxStock: 30,
      storageLocation: "IT Store Rack A-3",
      vendor: "Schneider Electric / Digilink",
      purchaseCost: 450,
      branchId,
    },
  ];

    for (const item of stockItemsData) {
      const s = await prisma.stockItem.create({ data: item });
      createdStockItems.push(s);
    }
    console.log(`Created ${createdStockItems.length} stock items.`);
  }

  // 3. Create a Confirmed Stock Receipt with Lines & Movements
  console.log("Creating confirmed procurement stock receipt...");
  const receipt = await prisma.stockReceipt.create({
    data: {
      receiptNumber: "REC-2026-0001",
      receiptDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      vendor: "Apex TechDirect Solutions Pvt Ltd",
      purchaseOrderRef: "PO-2026-0412",
      invoiceNumber: "INV-ATD-8821",
      totalAmount: 42500,
      storageLocation: "Central IT Store Room",
      receivedById: adminUser.id,
      status: "CONFIRMED",
      receivedCondition: "EXCELLENT",
      lines: {
        create: [
          {
            stockItemId: createdStockItems[0].id,
            quantity: 30,
            unitCost: 250,
            totalCost: 7500,
            receivedCondition: "EXCELLENT",
            storageLocation: "IT Store Rack A-1",
          },
          {
            stockItemId: createdStockItems[1].id,
            quantity: 20,
            unitCost: 450,
            totalCost: 9000,
            receivedCondition: "EXCELLENT",
            storageLocation: "IT Store Rack A-2",
          },
          {
            stockItemId: createdStockItems[3].id,
            quantity: 10,
            unitCost: 2200,
            totalCost: 22000,
            receivedCondition: "EXCELLENT",
            storageLocation: "IT Store Rack B-3",
          },
          {
            stockItemId: createdStockItems[4].id,
            quantity: 10,
            unitCost: 350,
            totalCost: 3500,
            receivedCondition: "EXCELLENT",
            storageLocation: "IT Store Bin B-2",
          },
        ],
      },
    },
  });

  // Record Stock Movements for Receipt
  await prisma.stockMovement.createMany({
    data: [
      {
        stockItemId: createdStockItems[0].id,
        type: "RECEIPT",
        quantity: 30,
        balanceAfter: 45,
        performedById: adminUser.id,
        referenceType: "RECEIPT",
        referenceId: receipt.receiptNumber,
        reason: "Initial Q1 Procurement delivery",
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
      {
        stockItemId: createdStockItems[1].id,
        type: "RECEIPT",
        quantity: 20,
        balanceAfter: 30,
        performedById: adminUser.id,
        referenceType: "RECEIPT",
        referenceId: receipt.receiptNumber,
        reason: "Initial Q1 Procurement delivery",
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
      {
        stockItemId: createdStockItems[4].id,
        type: "ISSUE_TO_EMPLOYEE",
        quantity: -6,
        balanceAfter: 4,
        performedById: adminUser.id,
        referenceType: "ASSIGNMENT",
        referenceId: "ISSUE-EMP-01",
        reason: "Issued for new engineering batch onboarding",
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  // 4. Create Individually Tracked IT Assets
  console.log("Creating Individually Tracked IT Assets...");
  const targetEmployee1 = allUsers[1] || allUsers[0];
  const targetEmployee2 = allUsers[2] || allUsers[0];

  const assetsData = [
    {
      assetCode: "AST-LAP-001",
      name: "Lenovo ThinkPad T14 Gen 4",
      category: AssetCategory.LAPTOP,
      brand: "Lenovo",
      model: "ThinkPad T14 Gen 4 (Core i7, 32GB RAM, 1TB NVMe)",
      serialNumber: "PF4A9821-2024",
      barcode: "BC-LAP-001-9821",
      purchaseDate: new Date("2024-04-10"),
      purchaseCost: 88500,
      vendor: "Lenovo Commercial Direct",
      invoiceNumber: "INV-LEN-7721",
      warrantyStart: new Date("2024-04-10"),
      warrantyExpiry: new Date("2027-04-09"), // 3-year onsite
      locationName: "Head Office - 3rd Floor IT Bay",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.ALLOCATED,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "EXCELLENT",
      status: AssetStatus.ASSIGNED,
      assignedToId: targetEmployee1.id,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Assigned with charger and laptop backpack.",
    },
    {
      assetCode: "AST-LAP-002",
      name: "Apple MacBook Pro 14 M3",
      category: AssetCategory.LAPTOP,
      brand: "Apple",
      model: "MacBook Pro 14-inch (M3 Pro, 18GB, 512GB Space Black)",
      serialNumber: "C02G9988MD6",
      barcode: "BC-LAP-002-MD6",
      purchaseDate: new Date("2024-06-15"),
      purchaseCost: 199900,
      vendor: "Apple India Retail Pvt Ltd",
      invoiceNumber: "INV-APL-0912",
      warrantyStart: new Date("2024-06-15"),
      warrantyExpiry: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000), // EXPIRING SOON in 20 days!
      locationName: "Head Office - Executive Suite",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.ALLOCATED,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "EXCELLENT",
      status: AssetStatus.ASSIGNED,
      assignedToId: targetEmployee2.id,
      departmentId: hrDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "AppleCare+ enrolled. MagSafe charger and sleeve provided.",
    },
    {
      assetCode: "AST-MON-001",
      name: "Dell UltraSharp 27 4K USB-C Monitor",
      category: AssetCategory.MONITOR,
      brand: "Dell",
      model: "UltraSharp U2723QE IPS Black Panel",
      serialNumber: "CN098234-DELL",
      barcode: "BC-MON-001-9823",
      purchaseDate: new Date("2024-08-20"),
      purchaseCost: 52000,
      vendor: "Dell India Commercial",
      invoiceNumber: "INV-DEL-3391",
      warrantyStart: new Date("2024-08-20"),
      warrantyExpiry: new Date("2027-08-19"),
      locationName: "IT Hardware Inventory Shelf #2",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.IN_STOCK,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "BRAND NEW",
      status: AssetStatus.AVAILABLE,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Ready for deployment. Tested with HDMI & DisplayPort.",
    },
    {
      assetCode: "AST-SRV-001",
      name: "Dell PowerEdge R750xs Rack Server",
      category: AssetCategory.SERVER,
      brand: "Dell",
      model: "PowerEdge R750xs (2x Intel Xeon Gold, 128GB RAM, 4x 1.92TB SAS SSD)",
      serialNumber: "8J920K1-SRV",
      barcode: "BC-SRV-001-8J92",
      purchaseDate: new Date("2023-11-10"),
      purchaseCost: 385000,
      vendor: "Wipro Infotech Enterprise",
      invoiceNumber: "INV-WIP-1102",
      warrantyStart: new Date("2023-11-10"),
      warrantyExpiry: new Date("2028-11-09"), // 5 years enterprise ProSupport
      locationName: "Server Room Rack 01 - U12",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.IN_STOCK,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "EXCELLENT",
      status: AssetStatus.AVAILABLE,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Configured with VMware ESXi 8.0 hypervisor.",
    },
    {
      assetCode: "AST-NET-001",
      name: "Cisco Catalyst 1000 24-Port Gigabit Switch",
      category: AssetCategory.NETWORK,
      brand: "Cisco",
      model: "C1000-24T-4G-L Managed Network Switch",
      serialNumber: "FOC251029-CISCO",
      barcode: "BC-NET-001-FOC2",
      purchaseDate: new Date("2023-05-18"),
      purchaseCost: 64000,
      vendor: "Ingram Micro India",
      invoiceNumber: "INV-ING-9081",
      warrantyStart: new Date("2023-05-18"),
      warrantyExpiry: new Date("2026-05-17"),
      locationName: "Network Operations Center (NOC)",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.UNDER_REPAIR,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "NEEDS REPAIR",
      status: AssetStatus.UNDER_MAINTENANCE,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Intermittent packet dropping on SFP Uplink Ports 25 & 26.",
    },
    {
      assetCode: "AST-PRN-001",
      name: "HP LaserJet Pro MFP 4104fdw All-in-One",
      category: AssetCategory.PRINTER,
      brand: "HP",
      model: "LaserJet Pro MFP 4104fdw Duplex Wireless Laser",
      serialNumber: "VNB3R1209-HP",
      barcode: "BC-PRN-001-VNB3",
      purchaseDate: new Date("2024-02-12"),
      purchaseCost: 37500,
      vendor: "Redington India Ltd",
      invoiceNumber: "INV-RED-4421",
      warrantyStart: new Date("2024-02-12"),
      warrantyExpiry: new Date("2027-02-11"),
      locationName: "Floor 2 Central Printing Hub",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.IN_STOCK,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "GOOD",
      status: AssetStatus.AVAILABLE,
      departmentId: hrDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Configured on static IP 192.168.10.45.",
    },
    {
      assetCode: "AST-UPS-001",
      name: "APC Smart-UPS 1500VA LCD 230V",
      category: AssetCategory.UPS,
      brand: "APC Schneider",
      model: "SMC1500I-2U Pure Sine Wave Line Interactive",
      serialNumber: "AS213901-APC",
      barcode: "BC-UPS-001-AS21",
      purchaseDate: new Date("2023-09-05"),
      purchaseCost: 48000,
      vendor: "Schneider Electric IT",
      invoiceNumber: "INV-SCH-7123",
      warrantyStart: new Date("2023-09-05"),
      warrantyExpiry: new Date("2026-09-04"),
      locationName: "Server Room UPS Rack U4",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.IN_STOCK,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "EXCELLENT",
      status: AssetStatus.AVAILABLE,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Battery health 98%. Battery replacement due late 2026.",
    },
    {
      assetCode: "AST-LAP-003",
      name: "Lenovo ThinkPad E14 Gen 2 (Damaged)",
      category: AssetCategory.LAPTOP,
      brand: "Lenovo",
      model: "ThinkPad E14 Gen 2 (Ryzen 5, 8GB RAM, 256GB)",
      serialNumber: "PF1X8829-2022",
      barcode: "BC-LAP-003-8829",
      purchaseDate: new Date("2022-03-15"),
      purchaseCost: 56000,
      vendor: "Lenovo Store",
      invoiceNumber: "INV-LEN-2291",
      warrantyStart: new Date("2022-03-15"),
      warrantyExpiry: new Date("2023-03-14"), // Expired
      locationName: "Damaged Equipment Quarantine Room",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.SCRAPPED,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "CRACKED / DAMAGED",
      status: AssetStatus.DAMAGED,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "LCD screen cracked, water damage on motherboard. Awaiting salvage evaluation.",
    },
    {
      assetCode: "AST-DSK-001",
      name: "Dell OptiPlex 3050 MT (Decommissioned)",
      category: AssetCategory.DESKTOP,
      brand: "Dell",
      model: "OptiPlex 3050 MicroTower (i5-7500, 8GB DDR4, 500GB HDD)",
      serialNumber: "7G99X21-DELL",
      barcode: "BC-DSK-001-7G99",
      purchaseDate: new Date("2018-05-10"),
      purchaseCost: 45000,
      vendor: "Dell India",
      invoiceNumber: "INV-DEL-1811",
      warrantyStart: new Date("2018-05-10"),
      warrantyExpiry: new Date("2021-05-09"), // Expired
      locationName: "E-Waste Disposal Bay",
      locationType: AssetLocationType.HEAD_OFFICE,
      stockStatus: AssetStockStatus.SCRAPPED,
      deliveryStatus: AssetDeliveryStatus.RECEIVED,
      source: AssetSource.NEW_PURCHASE,
      condition: "OBSOLETE",
      status: AssetStatus.RETIRED,
      departmentId: itDept?.id || null,
      branchId,
      createdById: adminUser.id,
      notes: "Fully deprecated. Hard drive securely wiped with DBAN certificate.",
    },
  ];

  const createdAssets = [];
  for (const a of assetsData) {
    const created = await prisma.asset.create({ data: a });
    createdAssets.push(created);
  }
  console.log(`Created ${createdAssets.length} individually tracked assets.`);

  // 5. Create Asset Allocation Records
  console.log("Creating Asset Allocation & History records...");
  await prisma.assetAllocation.create({
    data: {
      assetId: createdAssets[0].id,
      userId: targetEmployee1.id,
      allocatedById: adminUser.id,
      allocatedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      conditionOnIssue: "Brand new / Factory sealed condition",
      accessories: "Original 65W charger, power cable, laptop bag, USB mouse",
      handoverNotes: "Asset issued under company IT Policy v2.4. Signed physical receipt filed.",
    },
  });

  await prisma.assetAllocation.create({
    data: {
      assetId: createdAssets[1].id,
      userId: targetEmployee2.id,
      allocatedById: adminUser.id,
      allocatedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      conditionOnIssue: "Brand new pristine condition",
      accessories: "70W USB-C Power Adapter, 2m USB-C to MagSafe 3 Cable",
      handoverNotes: "Issued for executive design & management duties.",
    },
  });

  // Historical returned allocation
  await prisma.assetAllocation.create({
    data: {
      assetId: createdAssets[7].id, // The damaged laptop
      userId: targetEmployee1.id,
      allocatedById: adminUser.id,
      allocatedAt: new Date("2022-04-01"),
      returnedAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      conditionOnIssue: "Good working condition",
      conditionOnReturn: "Physical screen crack and liquid spill detected",
      accessories: "Charger returned intact",
      isRepairRequired: true,
      returnReceivedById: adminUser.id,
      inspectionNotes: "Device dropped during commute. Screen shattered, chassis dented.",
      damageNotes: "Internal motherboard short-circuit suspected.",
    },
  });

  // 6. Create Maintenance Ticket for Cisco Switch
  console.log("Creating Maintenance & Repair records...");
  await prisma.assetMaintenance.create({
    data: {
      maintenanceCode: "MNT-2026-0001",
      assetId: createdAssets[4].id, // Cisco switch
      problemDescription: "SFP Uplink ports 25 and 26 suffering 40% packet drops under load.",
      reportedDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      reportedById: adminUser.id,
      technicianName: "Pravin K (Senior Network Specialist)",
      serviceVendor: "Cisco Certified Partner TechNet Systems",
      startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      status: "IN_PROGRESS",
      cost: 4500,
      workPerformed: "Diagnostic firmware update performed; replacing faulty SFP-10G-SR transceiver modules.",
      partsReplaced: "Cisco 10G SFP+ Transceiver (Model SFP-10G-SR)",
      warrantyClaimStatus: "PENDING_CLAIM",
      notes: "Vendor RMA claim #RMA-88290 submitted to Cisco TAC.",
    },
  });

  // 7. Create System Stock Alerts (Low stock and Warranty)
  console.log("Generating initial live stock alerts...");
  // Alert 1: Dell Mouse Low stock
  await prisma.stockAlert.create({
    data: {
      type: "LOW_STOCK",
      severity: "CRITICAL",
      title: "Low Stock Alert: Dell Optical USB Wired Mouse MS116",
      message: "Current available quantity (4 PCS) has dropped below configured minimum threshold (10 PCS). Suggested reorder: 15 PCS.",
      stockItemId: createdStockItems[4].id,
      isResolved: false,
    },
  });

  // Alert 2: 65W Charger Low stock
  await prisma.stockAlert.create({
    data: {
      type: "LOW_STOCK",
      severity: "WARNING",
      title: "Low Stock Alert: 65W USB-C Laptop Power Adapter",
      message: "Current available quantity (3 PCS) is below minimum threshold (5 PCS). Suggested reorder: 8 PCS.",
      stockItemId: createdStockItems[6].id,
      isResolved: false,
    },
  });

  // Alert 3: MacBook Pro Warranty Expiring Soon
  await prisma.stockAlert.create({
    data: {
      type: "WARRANTY_EXPIRING",
      severity: "WARNING",
      title: "Warranty Expiring Soon: Apple MacBook Pro 14 M3",
      message: "Standard Apple 1-Year Limited Warranty for asset AST-LAP-002 expires in under 30 days. Verify extended warranty or AppleCare renewal.",
      assetId: createdAssets[1].id,
      isResolved: false,
    },
  });

  // 8. Create Audit Logs
  console.log("Logging initial audit logs...");
  await prisma.assetAuditLog.createMany({
    data: [
      {
        entityType: "STOCK_ITEM",
        entityId: createdStockItems[0].id,
        action: "CREATE",
        performedById: adminUser.id,
        details: "Created initial stock catalog item Cat6 Ethernet LAN Cable",
      },
      {
        entityType: "STOCK_RECEIPT",
        entityId: receipt.id,
        action: "RECEIPT_CONFIRMED",
        performedById: adminUser.id,
        details: "Confirmed procurement receipt REC-2026-0001 from Apex TechDirect Solutions",
      },
      {
        entityType: "ASSET",
        entityId: createdAssets[0].id,
        action: "CREATE",
        performedById: adminUser.id,
        details: "Registered new asset Lenovo ThinkPad T14 Gen 4 (AST-LAP-001)",
      },
      {
        entityType: "ASSET",
        entityId: createdAssets[0].id,
        action: "ASSIGNED",
        performedById: adminUser.id,
        details: `Assigned asset AST-LAP-001 to employee ${targetEmployee1.name}`,
      },
      {
        entityType: "MAINTENANCE",
        entityId: createdAssets[4].id,
        action: "MAINTENANCE_LOGGED",
        performedById: adminUser.id,
        details: "Opened maintenance ticket MNT-2026-0001 for Cisco Catalyst Switch",
      },
    ],
  });

  console.log("IT Asset & Stock Management data seeded successfully!");
}

main()
  .catch((e) => {
    console.error("Error seeding data:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
