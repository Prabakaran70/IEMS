import { prisma } from "../src/lib/prisma";
import {
  determineApprovalLevel,
  getTodayDateBounds,
} from "../src/lib/leave-approval-utils";
import { LeaveStatus, LeaveType, RoleLevel, UserStatus } from "@prisma/client";

async function runTests() {
  console.log("=================================================");
  console.log("DAILY LEAVE APPROVAL COUNT & MIDNIGHT RESET TESTS");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`[PASS] ${desc}`);
      passed++;
    } else {
      console.error(`[FAIL] ${desc}`);
      failed++;
    }
  }

  // -----------------------------------------------------------------
  // Scenario 1: Asia/Kolkata Timezone & Midnight Reset Logic
  // -----------------------------------------------------------------
  console.log("--- 1. Testing Asia/Kolkata Timezone & Midnight Reset ---");

  const now = new Date();
  const boundsToday = getTodayDateBounds(now, "Asia/Kolkata");
  console.log(`Current Asia/Kolkata Date: ${boundsToday.todayDateStr}`);
  console.log(`Query Window: ${boundsToday.queryStart.toISOString()} -> ${boundsToday.queryEnd.toISOString()}`);

  assert(boundsToday.isToday(now), "Current instant evaluates to today in Asia/Kolkata");

  // Simulate yesterday in Asia/Kolkata (24 hours prior)
  const yesterday = new Date(boundsToday.queryStart.getTime() - 1000);
  assert(!boundsToday.isToday(yesterday), "Timestamp from yesterday in Asia/Kolkata evaluates to false");

  // Simulate tomorrow in Asia/Kolkata (past 23:59:59.999 IST)
  const tomorrow = new Date(boundsToday.queryEnd.getTime() + 1000);
  assert(!boundsToday.isToday(tomorrow), "Timestamp from tomorrow evaluates to false for today's count");

  // Simulate evaluating bounds AT MIDNIGHT TOMORROW in Asia/Kolkata
  const boundsTomorrow = getTodayDateBounds(tomorrow, "Asia/Kolkata");
  assert(boundsTomorrow.todayDateStr !== boundsToday.todayDateStr, "Tomorrow in Asia/Kolkata produces a new calendar date string");
  assert(!boundsTomorrow.isToday(now), "Approvals from today automatically evaluate to false tomorrow (Midnight Reset to 0)");

  // -----------------------------------------------------------------
  // Scenario 2: Multi-Level Approvals & Progressive Count Increment
  // -----------------------------------------------------------------
  console.log("\n--- 2. Testing Progressive Increment & Multi-Level Approvals ---");

  const employee = await prisma.user.findFirst({
    where: { status: UserStatus.ACTIVE },
    include: { designation: true },
  });

  const approver1 = await prisma.user.findFirst({
    where: { status: UserStatus.ACTIVE, id: { not: employee?.id } },
    include: { designation: true },
  });

  const approver2 = await prisma.user.findFirst({
    where: { status: UserStatus.ACTIVE, id: { notIn: [employee?.id || "", approver1?.id || ""] } },
    include: { designation: true },
  });

  if (!employee || !approver1 || !approver2) {
    throw new Error("Need at least 3 active users for testing.");
  }

  const createdLeaveIds: string[] = [];
  const createdApprovalIds: string[] = [];

  // Helper to count today's approved actions in Asia/Kolkata
  async function getKolkataTodayApprovedCount(): Promise<number> {
    const bounds = getTodayDateBounds(new Date(), "Asia/Kolkata");
    const approvals = await prisma.leaveApproval.findMany({
      where: {
        status: LeaveStatus.APPROVED,
        approvedAt: { gte: bounds.queryStart, lte: bounds.queryEnd },
      },
    });
    // Filter strictly by Asia/Kolkata day
    const valid = approvals.filter((a) => bounds.isToday(a.approvedAt));
    // Deduplicate by approval action id
    const uniqueIds = new Set<string>();
    for (const a of valid) {
      uniqueIds.add(a.id);
    }
    return uniqueIds.size;
  }

  const baselineCount = await getKolkataTodayApprovedCount();
  console.log(`Baseline approved count today: ${baselineCount}`);

  // Test 2.1: First Approval Action (Level 1)
  const leaveA = await prisma.leaveRequest.create({
    data: {
      userId: employee.id,
      leaveType: LeaveType.CASUAL,
      startDate: new Date(),
      endDate: new Date(),
      reason: "Test leave A",
      status: LeaveStatus.PENDING,
      currentApproverId: approver1.id,
    },
  });
  createdLeaveIds.push(leaveA.id);

  const approval1 = await prisma.leaveApproval.create({
    data: {
      leaveRequestId: leaveA.id,
      approverId: approver1.id,
      approverName: approver1.name,
      approvalLevel: "Level 1",
      status: LeaveStatus.APPROVED,
      approvedAt: new Date(),
      notes: "Level 1 approved",
    },
  });
  createdApprovalIds.push(approval1.id);

  const countAfter1 = await getKolkataTodayApprovedCount();
  assert(countAfter1 === baselineCount + 1, `First approval increments count by 1 (expected ${baselineCount + 1}, got ${countAfter1})`);

  // Test 2.2: Second Approval Action on the SAME leave request by Level 2
  // (Multi-level approval according to existing workflow)
  const approval2 = await prisma.leaveApproval.create({
    data: {
      leaveRequestId: leaveA.id,
      approverId: approver2.id,
      approverName: approver2.name,
      approvalLevel: "Level 2",
      status: LeaveStatus.APPROVED,
      approvedAt: new Date(),
      notes: "Level 2 approved",
    },
  });
  createdApprovalIds.push(approval2.id);

  const countAfter2 = await getKolkataTodayApprovedCount();
  assert(
    countAfter2 === baselineCount + 2,
    `Second approval action on same leave request increments count to ${baselineCount + 2} (got ${countAfter2})`
  );

  // Test 2.3: Third Approval Action on a DIFFERENT leave request by Manager
  const leaveB = await prisma.leaveRequest.create({
    data: {
      userId: employee.id,
      leaveType: LeaveType.SICK,
      startDate: new Date(),
      endDate: new Date(),
      reason: "Test leave B",
      status: LeaveStatus.PENDING,
      currentApproverId: approver1.id,
    },
  });
  createdLeaveIds.push(leaveB.id);

  const approval3 = await prisma.leaveApproval.create({
    data: {
      leaveRequestId: leaveB.id,
      approverId: approver1.id,
      approverName: approver1.name,
      approvalLevel: "Manager",
      status: LeaveStatus.APPROVED,
      approvedAt: new Date(),
      notes: "Manager approved",
    },
  });
  createdApprovalIds.push(approval3.id);

  const countAfter3 = await getKolkataTodayApprovedCount();
  assert(
    countAfter3 === baselineCount + 3,
    `Third approval action increments count to ${baselineCount + 3} (got ${countAfter3})`
  );

  // Test 2.4: Duplicate Action Prevention (Exact same approval record fetched twice)
  const countWithDeduplication = await getKolkataTodayApprovedCount();
  assert(
    countWithDeduplication === baselineCount + 3,
    `Duplicate counting prevented: Count remains steady at ${baselineCount + 3}`
  );

  // -----------------------------------------------------------------
  // Scenario 3: Tomorrow Midnight Reset Verification
  // -----------------------------------------------------------------
  console.log("\n--- 3. Testing Midnight Reset Query Simulation ---");

  // If we query database using tomorrow's bounds, existing approvals should yield 0
  const tomorrowApprovals = await prisma.leaveApproval.findMany({
    where: {
      status: LeaveStatus.APPROVED,
      approvedAt: { gte: boundsTomorrow.queryStart, lte: boundsTomorrow.queryEnd },
    },
  });
  const validTomorrow = tomorrowApprovals.filter((a) => boundsTomorrow.isToday(a.approvedAt));
  assert(
    validTomorrow.length === 0,
    `Tomorrow query starts at 0 automatically without frontend timers (got ${validTomorrow.length})`
  );

  // Clean up test records
  console.log("\n--- Cleaning up test records ---");
  await prisma.leaveApproval.deleteMany({
    where: { id: { in: createdApprovalIds } },
  });
  await prisma.leaveRequest.deleteMany({
    where: { id: { in: createdLeaveIds } },
  });
  console.log("Cleanup complete.");

  console.log("\n=================================================");
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) process.exit(1);
}

runTests()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
