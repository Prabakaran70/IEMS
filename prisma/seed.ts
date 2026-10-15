import { PrismaClient, RoleLevel, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("--> Starting enterprise seed data deployment...");

  const defaultPassword = "Password123!";
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  // 1. Create / Upsert Designations
  console.log("Seeding designations...");
  const designationDefinitions: { title: string; roleLevel: RoleLevel }[] = [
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

  // 2. Create / Upsert Products
  console.log("Seeding financial products...");
  const productNames = ["Gold Loan", "Vehicle Loan", "Microfinance", "CASA"];
  const products: Record<string, string> = {};

  for (const name of productNames) {
    const record = await prisma.product.upsert({
      where: { name },
      update: {},
      create: {
        name,
        description: `Enterprise standard line of business: ${name}`,
      },
    });
    products[name] = record.id;
  }

  // 3. Create Super Admin User
  console.log("Seeding Super Admin user...");
  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@company.com" },
    update: {
      passwordHash,
      designationId: designations["Super Admin / HR"],
      status: UserStatus.ACTIVE,
    },
    create: {
      employeeId: "EMP-001",
      name: "Marcus Vance",
      email: "admin@company.com",
      passwordHash,
      phone: "+1-800-555-0101",
      designationId: designations["Super Admin / HR"],
      status: UserStatus.ACTIVE,
    },
  });
  console.log(`✓ Super Admin created: ${superAdmin.email} (${superAdmin.employeeId})`);

  // 4. Create Cluster Manager User
  console.log("Seeding Cluster Manager user...");
  const clusterManager = await prisma.user.upsert({
    where: { email: "cm.north@company.com" },
    update: {
      passwordHash,
      designationId: designations["Cluster Manager"],
      status: UserStatus.ACTIVE,
    },
    create: {
      employeeId: "EMP-002",
      name: "Eleanor Sterling",
      email: "cm.north@company.com",
      passwordHash,
      phone: "+1-800-555-0102",
      designationId: designations["Cluster Manager"],
      status: UserStatus.ACTIVE,
    },
  });
  console.log(`✓ Cluster Manager created: ${clusterManager.email} (${clusterManager.employeeId})`);

  // 5. Create Cluster & link Cluster Manager
  console.log("Seeding North Metro Cluster...");
  const cluster = await prisma.cluster.upsert({
    where: { name: "North Metro Cluster" },
    update: {
      clusterManagerId: clusterManager.id,
    },
    create: {
      name: "North Metro Cluster",
      clusterManagerId: clusterManager.id,
    },
  });
  console.log(`✓ Cluster created: ${cluster.name} [ID: ${cluster.id}]`);

  // 6. Create Branches under this Cluster
  console.log("Seeding Branches...");
  const branch1 = await prisma.branch.upsert({
    where: { code: "BR-001" },
    update: {
      name: "Branch 001 - Downtown",
      clusterId: cluster.id,
      latitude: 12.9716,
      longitude: 77.5946,
      geofenceRadiusMeters: 100,
    },
    create: {
      name: "Branch 001 - Downtown",
      code: "BR-001",
      clusterId: cluster.id,
      latitude: 12.9716,
      longitude: 77.5946,
      geofenceRadiusMeters: 100,
    },
  });

  const branch2 = await prisma.branch.upsert({
    where: { code: "BR-002" },
    update: {
      name: "Branch 002 - City West",
      clusterId: cluster.id,
      latitude: 12.9780,
      longitude: 77.5700,
      geofenceRadiusMeters: 100,
    },
    create: {
      name: "Branch 002 - City West",
      code: "BR-002",
      clusterId: cluster.id,
      latitude: 12.9780,
      longitude: 77.5700,
      geofenceRadiusMeters: 100,
    },
  });
  console.log(`✓ Branches created: ${branch1.name} & ${branch2.name}`);

  // 7. Assign 1 Branch Manager to "Branch 001"
  console.log("Seeding Branch Manager for Branch 001...");
  const branchManager = await prisma.user.upsert({
    where: { email: "bm.downtown@company.com" },
    update: {
      passwordHash,
      designationId: designations["Branch Manager"],
      branchId: branch1.id,
      status: UserStatus.ACTIVE,
    },
    create: {
      employeeId: "EMP-003",
      name: "David Miller",
      email: "bm.downtown@company.com",
      passwordHash,
      phone: "+1-800-555-0103",
      designationId: designations["Branch Manager"],
      branchId: branch1.id,
      status: UserStatus.ACTIVE,
    },
  });

  // Link Branch Manager to Branch 001
  await prisma.branch.update({
    where: { id: branch1.id },
    data: { branchManagerId: branchManager.id },
  });
  console.log(`✓ Branch Manager assigned: ${branchManager.email} (${branchManager.employeeId}) -> ${branch1.name}`);

  // 8. Add 3 Branch Staff in "Branch 001"
  // 1 ABM in "Gold Loan"
  // 1 CSO in "Vehicle Loan"
  // 1 SO in "Microfinance"
  console.log("Seeding Branch 001 operational staff...");
  const staffMembers = [
    {
      employeeId: "EMP-004",
      name: "Sarah Chen",
      email: "abm.downtown@company.com",
      designationTitle: "Assistant Branch Manager",
      productName: "Gold Loan",
    },
    {
      employeeId: "EMP-005",
      name: "James Wilson",
      email: "cso.downtown@company.com",
      designationTitle: "Customer Service Officer",
      productName: "Vehicle Loan",
    },
    {
      employeeId: "EMP-006",
      name: "Priya Sharma",
      email: "so.downtown@company.com",
      designationTitle: "Service Officer",
      productName: "Microfinance",
    },
  ];

  for (const staff of staffMembers) {
    const user = await prisma.user.upsert({
      where: { email: staff.email },
      update: {
        passwordHash,
        designationId: designations[staff.designationTitle],
        branchId: branch1.id,
        productId: products[staff.productName],
        status: UserStatus.ACTIVE,
      },
      create: {
        employeeId: staff.employeeId,
        name: staff.name,
        email: staff.email,
        passwordHash,
        phone: "+1-800-555-0109",
        designationId: designations[staff.designationTitle],
        branchId: branch1.id,
        productId: products[staff.productName],
        status: UserStatus.ACTIVE,
      },
    });
    console.log(`✓ Branch Staff created: ${user.name} (${user.email} - ${staff.designationTitle} [${staff.productName}])`);
  }

  console.log("=================================================");
  console.log("Enterprise Database Seeding Completed Successfully!");
  console.log("All accounts initialized with password: Password123!");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Seed execution failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
