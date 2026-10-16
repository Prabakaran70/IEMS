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
      "users", 
      "branches", 
      "clusters", 
      "products", 
      "designations" 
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
