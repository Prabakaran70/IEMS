import { PrismaClient, RoleLevel, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("==================================================================");
  console.log("--> 1. PURGING ALL EXISTING DATA FROM DATABASE (TRUNCATE CASCADE)");
  console.log("==================================================================");

  // Safely wipe all application tables in PostgreSQL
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

  console.log("✓ All 27 database tables have been completely cleared.");

  console.log("==================================================================");
  console.log("--> 2. SEEDING MASTER SUPER ADMIN ENTITIES");
  console.log("==================================================================");

  const defaultPassword = process.env.SUPERADMIN_PASSWORD || "Password123!";
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  // 1. Create Super Admin Designation
  console.log("• Creating Super Admin Designation...");
  const designation = await prisma.designation.create({
    data: {
      title: "Super Admin / Executive",
      roleLevel: RoleLevel.SUPER_ADMIN,
    },
  });

  // 2. Create Master Super Admin AppRole with 100% full CRUD matrix
  console.log("• Creating Super Admin AppRole (Universal Permissions)...");
  const appRole = await prisma.appRole.create({
    data: {
      name: "Super Admin",
      description:
        "Master Administrator role with unrestricted enterprise privileges across all modules (Read, View, Edit, Delete).",
      isSystem: true,
      canViewEmployees: true,
      canCreateEmployees: true,
      canEditEmployees: true,
      canDeleteEmployees: true,
      canViewBranches: true,
      canCreateBranches: true,
      canEditBranches: true,
      canDeleteBranches: true,
      canViewAttendance: true,
      canExportAttendance: true,
      scopeAttendanceAll: true,
      canViewLeaves: true,
      canApproveLeaves: true,
      scopeLeavesAll: true,
      canViewOnDuty: true,
      canApproveOnDuty: true,
      scopeOnDutyAll: true,
      canViewReports: true,
      canExportReports: true,
      canManageRoles: true,
      canManageDepartments: true,
      canViewAssets: true,
      canRequestAssets: true,
      canApproveL1Assets: true,
      canApproveL2Assets: true,
      canManageAssetPayments: true,
      canManageInventory: true,
    },
  });

  // 3. Create Super Admin User Account
  console.log("• Creating Super Admin User Account...");
  const user = await prisma.user.create({
    data: {
      employeeId: "EMP-001",
      name: "Marcus Vance",
      email: "admin@company.com",
      phone: "+91-98765-00001",
      passwordHash,
      status: UserStatus.ACTIVE,
      designationId: designation.id,
      appRoleId: appRole.id,
    },
  });

  console.log("==================================================================");
  console.log("✓ SUCCESS: Database reset complete. Only Super Admin exists!");
  console.log("==================================================================");
  console.log("CREDENTIALS:");
  console.log(`- Email:       admin@company.com`);
  console.log(`- Employee ID: EMP-001`);
  console.log(`- Password:    ${defaultPassword}`);
  console.log(`- Role:        ${appRole.name} (${designation.title})`);
  console.log(`- User ID:     ${user.id}`);
  console.log("==================================================================");
}

main()
  .catch((e) => {
    console.error("Database reset error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
