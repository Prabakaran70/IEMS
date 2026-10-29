import { PrismaClient, RoleLevel, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("=================================================");
  console.log("--> Starting RupeeApex Enterprise Initial Setup...");
  console.log("--> Policy: Super Admin only at startup with full read/write master permissions.");
  console.log("=================================================");

  const defaultPassword = process.env.SUPERADMIN_PASSWORD || "Password123!";
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  // 1. Ensure Baseline Designations exist
  console.log("1. Setting up system designations...");
  const designationDefinitions: { title: string; roleLevel: RoleLevel }[] = [
    { title: "Super Admin", roleLevel: RoleLevel.SUPER_ADMIN },
    { title: "Super Admin / HR", roleLevel: RoleLevel.SUPER_ADMIN },
    { title: "Cluster Manager", roleLevel: RoleLevel.CLUSTER_MANAGER },
    { title: "Branch Manager", roleLevel: RoleLevel.BRANCH_MANAGER },
    { title: "Assistant Branch Manager", roleLevel: RoleLevel.BRANCH_STAFF },
    { title: "Customer Service Officer", roleLevel: RoleLevel.BRANCH_STAFF },
    { title: "Senior Service Officer", roleLevel: RoleLevel.BRANCH_STAFF },
    { title: "Service Officer", roleLevel: RoleLevel.BRANCH_STAFF },
  ];

  const designations: Record<string, string> = {};
  for (const des of designationDefinitions) {
    const record = await prisma.designation.upsert({
      where: { title: des.title },
      update: { roleLevel: des.roleLevel },
      create: { title: des.title, roleLevel: des.roleLevel },
    });
    designations[des.title] = record.id;
  }

  // 2. Ensure Baseline Product lines exist
  console.log("2. Setting up product lines...");
  const productNames = ["Gold Loan", "Vehicle Loan", "Microfinance", "CASA"];
  for (const name of productNames) {
    await prisma.product.upsert({
      where: { name },
      update: {},
      create: {
        name,
        description: `Line of business: ${name}`,
      },
    });
  }

  // 3. Dynamic Roles & 100% Full Master Permission Matrix
  console.log("3. Setting up Dynamic Roles & Super Admin Master Role...");
  const superAdminRole = await prisma.appRole.upsert({
    where: { name: "Super Admin" },
    update: {
      description: "Full master administrative control across entire organization (read/write)",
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
    create: {
      name: "Super Admin",
      description: "Full master administrative control across entire organization (read/write)",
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

  // Base roles for future delegation by Super Admin
  await prisma.appRole.upsert({
    where: { name: "HR Admin" },
    update: {},
    create: {
      name: "HR Admin",
      description: "Corporate HR personnel administration, leave audit & onboarding",
      isSystem: false,
      canViewEmployees: true,
      canCreateEmployees: true,
      canEditEmployees: true,
      canDeleteEmployees: false,
      canViewBranches: true,
      canCreateBranches: false,
      canEditBranches: false,
      canDeleteBranches: false,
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
      canManageRoles: false,
      canManageDepartments: true,
      canViewAssets: true,
      canRequestAssets: true,
      canApproveL1Assets: false,
      canApproveL2Assets: false,
      canManageAssetPayments: false,
      canManageInventory: false,
    },
  });

  await prisma.appRole.upsert({
    where: { name: "Department Head" },
    update: {},
    create: {
      name: "Department Head",
      description: "Supervises internal department team, reviews department leaves & attendance",
      isSystem: false,
      canViewEmployees: true,
      canCreateEmployees: false,
      canEditEmployees: false,
      canDeleteEmployees: false,
      canViewBranches: false,
      canCreateBranches: false,
      canEditBranches: false,
      canDeleteBranches: false,
      canViewAttendance: true,
      canExportAttendance: false,
      scopeAttendanceAll: false,
      canViewLeaves: true,
      canApproveLeaves: true,
      scopeLeavesAll: false,
      canViewOnDuty: true,
      canApproveOnDuty: true,
      scopeOnDutyAll: false,
      canViewReports: false,
      canExportReports: false,
      canManageRoles: false,
      canManageDepartments: false,
      canViewAssets: true,
      canRequestAssets: true,
      canApproveL1Assets: false,
      canApproveL2Assets: false,
      canManageAssetPayments: false,
      canManageInventory: false,
    },
  });

  // 4. Default Dynamic Departments
  console.log("4. Setting up corporate departments...");
  const defaultDepartments = [
    { name: "Human Resources", code: "HR", description: "Talent acquisition, personnel management & payroll compliance" },
    { name: "Finance & Accounts", code: "FIN", description: "Corporate treasury, financial auditing & accounts" },
    { name: "Operations & Compliance", code: "OPS", description: "Central branch oversight and compliance monitoring" },
    { name: "Information Technology", code: "IT", description: "Systems administration, cybersecurity and tech infrastructure" },
  ];

  for (const dept of defaultDepartments) {
    await prisma.department.upsert({
      where: { code: dept.code },
      update: {},
      create: dept,
    });
  }

  // 5. Register Head Office as Primary Corporate Location
  console.log("5. Registering Corporate Head Office...");
  const headOffice = await prisma.branch.upsert({
    where: { code: "HQ-001" },
    update: {
      name: "Corporate Head Office",
      isHeadOffice: true,
    },
    create: {
      code: "HQ-001",
      name: "Corporate Head Office",
      latitude: 13.0827,
      longitude: 80.2707,
      geofenceRadiusMeters: 200,
      isHeadOffice: true,
    },
  });

  // 6. Create / Update Super Admin Account (EMP-001)
  console.log("6. Initializing Super Admin Account (EMP-001)...");
  const superAdminEmail = process.env.SUPERADMIN_EMAIL || "superadmin@company.com";
  const superAdmin = await prisma.user.upsert({
    where: { employeeId: "EMP-001" },
    update: {
      name: "Super Admin",
      email: superAdminEmail,
      passwordHash,
      phone: "+91-98765-00001",
      designationId: designations["Super Admin"] || designations["Super Admin / HR"],
      branchId: headOffice.id,
      appRoleId: superAdminRole.id,
      status: UserStatus.ACTIVE,
    },
    create: {
      employeeId: "EMP-001",
      name: "Super Admin",
      email: superAdminEmail,
      passwordHash,
      phone: "+91-98765-00001",
      designationId: designations["Super Admin"] || designations["Super Admin / HR"],
      branchId: headOffice.id,
      appRoleId: superAdminRole.id,
      status: UserStatus.ACTIVE,
    },
  });

  // 7. Ensure only Super Admin login exists at startup: transfer foreign key references to Super Admin
  console.log("7. Ensuring only Super Admin login exists at startup...");
  await prisma.assetAuditLog.updateMany({
    data: { performedById: superAdmin.id },
  });
  await prisma.assetAllocation.updateMany({
    data: { userId: superAdmin.id, allocatedById: superAdmin.id },
  });
  await prisma.assetTicket.updateMany({
    data: { requesterId: superAdmin.id },
  });

  // Remove all other user records so ONLY Super Admin exists in the application
  const deletedUsers = await prisma.user.deleteMany({
    where: {
      id: { not: superAdmin.id },
    },
  });
  console.log(`Cleaned up ${deletedUsers.count} non-superadmin user(s).`);

  console.log("=================================================");
  console.log("✓ SUCCESS: Organization Foundation Initialized!");
  console.log(`Login Email:       ${superAdmin.email}`);
  console.log(`Alternative ID:    ${superAdmin.employeeId}`);
  console.log(`Password:          ${defaultPassword}`);
  console.log(`Role:              Super Admin (100% Read/Write Permissions Across All Modules)`);
  console.log(`Location:          ${headOffice.name}`);
  console.log(`Users in System:   1 (Super Admin ONLY)`);
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Super Admin setup failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
