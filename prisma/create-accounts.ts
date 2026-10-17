import { PrismaClient, RoleLevel, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("=================================================");
  console.log("--> Initializing Fresh RupeeApex Accounts Only...");
  console.log("--> Note: No attendance, on-duty, or leave logs will be created.");
  console.log("=================================================");

  const defaultPassword = "Password123!";
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  // 1. Create Designations
  console.log("1. Setting up Designations...");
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

  // 2. Create Products
  console.log("2. Setting up Product Lines...");
  const productNames = ["Gold Loan", "Vehicle Loan", "Microfinance", "CASA"];
  const products: Record<string, string> = {};

  for (const name of productNames) {
    const record = await prisma.product.upsert({
      where: { name },
      update: {},
      create: {
        name,
        description: `Line of business: ${name}`,
      },
    });
    products[name] = record.id;
  }

  // 3. Create Super Admin User
  console.log("3. Creating Super Admin Account...");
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
      phone: "+91-98765-00001",
      designationId: designations["Super Admin / HR"],
      status: UserStatus.ACTIVE,
    },
  });
  console.log(`   ✓ Super Admin: ${superAdmin.name} (${superAdmin.email} | ${superAdmin.employeeId})`);

  // 4. Create Cluster Manager User
  console.log("4. Creating Cluster Manager Account...");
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
      phone: "+91-98765-00002",
      designationId: designations["Cluster Manager"],
      status: UserStatus.ACTIVE,
    },
  });
  console.log(`   ✓ Cluster Manager: ${clusterManager.name} (${clusterManager.email} | ${clusterManager.employeeId})`);

  // 5. Create Cluster
  console.log("5. Creating Region / Cluster...");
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
  console.log(`   ✓ Cluster: ${cluster.name}`);

  // 6. Create Branches
  console.log("6. Creating Operational Branches...");
  const branch1 = await prisma.branch.upsert({
    where: { code: "BR-001" },
    update: {
      name: "Downtown Branch",
      clusterId: cluster.id,
      latitude: 12.9716,
      longitude: 77.5946,
      geofenceRadiusMeters: 100,
    },
    create: {
      name: "Downtown Branch",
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
      name: "City West Branch",
      clusterId: cluster.id,
      latitude: 12.9780,
      longitude: 77.5700,
      geofenceRadiusMeters: 100,
    },
    create: {
      name: "City West Branch",
      code: "BR-002",
      clusterId: cluster.id,
      latitude: 12.9780,
      longitude: 77.5700,
      geofenceRadiusMeters: 100,
    },
  });
  console.log(`   ✓ Branches: ${branch1.name} (${branch1.code}), ${branch2.name} (${branch2.code})`);

  // 7. Create Branch Manager User & Link to Branch 1
  console.log("7. Creating Branch Manager Account...");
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
      phone: "+91-98765-00003",
      designationId: designations["Branch Manager"],
      branchId: branch1.id,
      status: UserStatus.ACTIVE,
    },
  });

  await prisma.branch.update({
    where: { id: branch1.id },
    data: { branchManagerId: branchManager.id },
  });
  console.log(`   ✓ Branch Manager: ${branchManager.name} (${branchManager.email} | ${branchManager.employeeId})`);

  // 8. Create Branch Staff Accounts
  console.log("8. Creating Branch Staff Accounts...");
  const staffMembers = [
    {
      employeeId: "EMP-004",
      name: "Sarah Chen",
      email: "abm.downtown@company.com",
      phone: "+91-98765-00004",
      designationTitle: "Assistant Branch Manager",
      productName: "Gold Loan",
    },
    {
      employeeId: "EMP-005",
      name: "James Wilson",
      email: "cso.downtown@company.com",
      phone: "+91-98765-00005",
      designationTitle: "Customer Service Officer",
      productName: "Vehicle Loan",
    },
    {
      employeeId: "EMP-006",
      name: "Priya Sharma",
      email: "so.downtown@company.com",
      phone: "+91-98765-00006",
      designationTitle: "Service Officer",
      productName: "Microfinance",
    },
    {
      employeeId: "EMP-007",
      name: "Alex Kumar",
      email: "csa.downtown@company.com",
      phone: "+91-98765-00007",
      designationTitle: "Service Officer",
      productName: "CASA",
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
        phone: staff.phone,
        designationId: designations[staff.designationTitle],
        branchId: branch1.id,
        productId: products[staff.productName],
        status: UserStatus.ACTIVE,
      },
    });
    console.log(`   ✓ Staff: ${user.name} (${user.email} | ${staff.employeeId} - ${staff.productName})`);
  }

  console.log("=================================================");
  console.log("✓ SUCCESS: Accounts and Master Structure created!");
  console.log("✓ Attendance records: 0");
  console.log("✓ On-Duty records: 0");
  console.log("✓ Leave records: 0");
  console.log("All accounts password: Password123!");
  console.log("=================================================");
}

main()
  .catch((e) => {
    console.error("Account creation failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
