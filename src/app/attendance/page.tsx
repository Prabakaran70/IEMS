import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AppShell } from "@/components/layout/app-shell";
import { AttendanceClient } from "./attendance-client";
import { AttendanceRecordItem } from "@/components/attendance/attendance-history";

export const metadata = {
  title: "Daily Attendance | Apex HRMS",
};

export default async function AttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Super Admin is Executive Overseer -> redirect to Master Attendance & Payroll Reports
  if (session.user.roleLevel === RoleLevel.SUPER_ADMIN) {
    redirect("/admin/reports");
  }

  // Fetch full user record with assigned branch
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      branch: true,
      designation: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  // Find today's attendance record
  const now = new Date();
  const todayDateOnly = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  const todayRecord = await prisma.attendance.findUnique({
    where: {
      userId_date: {
        userId: user.id,
        date: todayDateOnly,
      },
    },
  });

  // Fetch past 30 days history
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const historyRecords = await prisma.attendance.findMany({
    where: {
      userId: user.id,
      date: {
        gte: thirtyDaysAgo,
      },
    },
    orderBy: {
      date: "desc",
    },
  });

  // Check if employee has an approved leave today
  const todayApprovedLeave = await prisma.leaveRequest.findFirst({
    where: {
      userId: user.id,
      status: "APPROVED",
      startDate: { lte: todayDateOnly },
      endDate: { gte: todayDateOnly },
    },
  });

  const branchData = user.branch
    ? {
        id: user.branch.id,
        name: user.branch.name,
        code: user.branch.code,
        latitude: user.branch.latitude,
        longitude: user.branch.longitude,
        geofenceRadiusMeters: user.branch.geofenceRadiusMeters,
      }
    : null;

  return (
    <AppShell user={session.user}>
      <AttendanceClient
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          employeeId: user.employeeId,
          designationTitle: user.designation.title,
        }}
        branch={branchData}
        todayAttendance={todayRecord as AttendanceRecordItem | null}
        todayApprovedLeave={todayApprovedLeave ? {
          id: todayApprovedLeave.id,
          leaveType: todayApprovedLeave.leaveType,
          reason: todayApprovedLeave.reason,
        } : null}
        historyRecords={historyRecords as AttendanceRecordItem[]}
      />
    </AppShell>
  );
}
