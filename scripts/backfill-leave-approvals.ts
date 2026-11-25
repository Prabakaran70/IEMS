import { prisma } from "../src/lib/prisma";
import { determineApprovalLevel } from "../src/lib/leave-approval-utils";
import { LeaveStatus } from "@prisma/client";

async function main() {
  console.log("Backfilling existing approved leaves...");

  const approvedLeaves = await prisma.leaveRequest.findMany({
    where: {
      status: LeaveStatus.APPROVED,
    },
    include: {
      actionTakenBy: {
        include: {
          designation: true,
          appRole: true,
          managedDepartment: true,
        },
      },
      currentApprover: {
        include: {
          designation: true,
          appRole: true,
          managedDepartment: true,
        },
      },
      approvals: true,
    },
  });

  console.log(`Found ${approvedLeaves.length} approved leave requests to inspect.`);

  for (const leave of approvedLeaves) {
    const approver = leave.actionTakenBy || leave.currentApprover;
    const approvalTimestamp = leave.approvedAt || leave.updatedAt || leave.createdAt;

    const level =
      leave.approvalLevel ||
      determineApprovalLevel({
        roleLevel: approver?.designation?.roleLevel,
        designationTitle: approver?.designation?.title,
        appRoleName: approver?.appRole?.name,
        isDeptHead: Boolean(approver?.managedDepartment),
      });

    // Update leave request if approvalLevel or approvedAt is missing
    if (!leave.approvalLevel || !leave.approvedAt) {
      await prisma.leaveRequest.update({
        where: { id: leave.id },
        data: {
          approvalLevel: level,
          approvedAt: approvalTimestamp,
        },
      });
      console.log(`Updated LeaveRequest ${leave.id}: Level = ${level}, ApprovedAt = ${approvalTimestamp.toISOString()}`);
    }

    // Create LeaveApproval entry if none exists
    if (leave.approvals.length === 0 && approver) {
      await prisma.leaveApproval.create({
        data: {
          leaveRequestId: leave.id,
          approverId: approver.id,
          approverName: approver.name,
          approvalLevel: level,
          status: LeaveStatus.APPROVED,
          approvedAt: approvalTimestamp,
        },
      });
      console.log(`Created LeaveApproval record for LeaveRequest ${leave.id}`);
    }
  }

  console.log("Backfill complete!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
