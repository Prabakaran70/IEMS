import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=================================================");
  console.log("--> Purging ALL data from database...");
  console.log("=================================================");

  // Use raw TRUNCATE CASCADE for PostgreSQL to clean all tables regardless of foreign key cycles
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE 
      "attendances",
      "on_duty_requests",
      "leave_requests",
      "office_request_notifications",
      "office_request_histories",
      "office_requests",
      "asset_audit_logs",
      "stock_alerts",
      "asset_maintenances",
      "stock_assignments",
      "stock_movements",
      "stock_receipt_lines",
      "stock_receipts",
      "stock_items",
      "asset_allocations",
      "asset_movements",
      "asset_tickets",
      "assets",
      "users",
      "designations",
      "app_roles",
      "departments",
      "products",
      "branches",
      "clusters",
      "leave_type_settings",
      "system_settings"
    CASCADE;
  `);

  console.log("✓ All tables cleared successfully:");
  console.log("  - attendances: 0");
  console.log("  - on_duty_requests: 0");
  console.log("  - leave_requests: 0");
  console.log("  - users: 0");
  console.log("  - branches: 0");
  console.log("  - clusters: 0");
  console.log("  - products: 0");
  console.log("  - designations: 0");
  console.log("=================================================");
  console.log("Database is completely empty.");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Purge failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
