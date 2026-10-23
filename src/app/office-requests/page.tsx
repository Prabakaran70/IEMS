import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/layout/app-shell";
import {
  canManageOfficeRequests,
  canRaiseOfficeRequest,
  isAdminManager,
  isAccountsAdmin,
} from "@/lib/rbac";
import { OfficeRequestsClient } from "./office-requests-client";

export const metadata = {
  title: "Office & Department Requests | RupeeApex HRMS",
  description: "Departmental stationery, supplies and non-IT requisitions management",
};

export default async function OfficeRequestsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  // User profile information for role-checking
  const userRecord = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      departmentId: true,
      department: {
        select: { id: true, name: true, code: true },
      },
      branchId: true,
      branch: {
        select: { id: true, name: true, code: true },
      },
    },
  });

  const sessionWithProfile = {
    ...session.user,
    departmentId: userRecord?.departmentId || null,
    departmentName: userRecord?.department?.name || null,
  };

  const isManager = canManageOfficeRequests(sessionWithProfile);
  const canRaise = canRaiseOfficeRequest(sessionWithProfile);
  const userIsAdminManager = isAdminManager(sessionWithProfile);
  const userIsAccountsAdmin = isAccountsAdmin(sessionWithProfile);

  const requestInclude = {
    department: { select: { id: true, name: true, code: true } },
    branch: { select: { id: true, name: true, code: true } },
    requester: {
      select: { id: true, name: true, employeeId: true, email: true },
    },
    proposedBy: {
      select: { id: true, name: true, employeeId: true },
    },
    budgetApprovedBy: {
      select: { id: true, name: true, employeeId: true },
    },
    receiptUploadedBy: {
      select: { id: true, name: true, employeeId: true },
    },
    stockAcceptedBy: {
      select: { id: true, name: true, employeeId: true },
    },
    rejectedBy: {
      select: { id: true, name: true, employeeId: true },
    },
    history: {
      include: {
        performedBy: {
          select: { id: true, name: true, employeeId: true },
        },
      },
      orderBy: { createdAt: "desc" as const },
    },
  };

  // Parallel data loading
  const [departments, branches, myRequests, allRequests, notifications] =
    await Promise.all([
      // 1. Corporate Departments
      prisma.department.findMany({
        select: {
          id: true,
          name: true,
          code: true,
        },
        orderBy: { name: "asc" },
      }),

      // 2. Branches
      prisma.branch.findMany({
        select: {
          id: true,
          name: true,
          code: true,
        },
        orderBy: { name: "asc" },
      }),

      // 3. Current user's own requests
      prisma.officeRequest.findMany({
        where: { requesterId: session.user.id },
        include: requestInclude,
        orderBy: { createdAt: "desc" },
      }),

      // 4. Company-wide requests (loaded for Admin Manager, Accounts Admin, Super Admin)
      isManager
        ? prisma.officeRequest.findMany({
            include: requestInclude,
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),

      // 5. User notifications for office requests
      prisma.officeRequestNotification.findMany({
        where: { userId: session.user.id },
        include: {
          request: {
            select: { id: true, requestNumber: true, title: true, status: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

  return (
    <AppShell user={session.user}>
      <OfficeRequestsClient
        currentUser={{
          id: session.user.id,
          name: session.user.name || "Employee",
          email: session.user.email || "",
          employeeId: session.user.employeeId,
          roleLevel: session.user.roleLevel,
          designationTitle: session.user.designationTitle,
          departmentId: userRecord?.departmentId || null,
          departmentName: userRecord?.department?.name || null,
          branchId: userRecord?.branchId || null,
          branchName: userRecord?.branch?.name || null,
        }}
        canRaise={canRaise}
        isAdminManager={userIsAdminManager}
        isAccountsAdmin={userIsAccountsAdmin}
        isManager={isManager}
        departments={departments}
        branches={branches}
        myRequests={myRequests}
        allRequests={allRequests}
        notifications={notifications}
      />
    </AppShell>
  );
}
