import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";
import { AttendanceClient } from "./attendance-client";
import { AttendanceRecordItem } from "@/components/attendance/attendance-history";
import { getAttendanceStatus } from "@/lib/attendance-time";

export const metadata = {
  title: "Daily Attendance | RupeeApex HRMS",
};

export default async function AttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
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
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const todayRecord = await prisma.attendance.findFirst({
      where: {
        userId: user.id,
        OR: [
          { date: todayUtc },
          { punchInTime: { gte: todayStart, lte: todayEnd } },
        ],
      },
      orderBy: [{
        createdAt: "desc",
      }],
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
      orderBy: [
        { date: "desc" },
        { punchInTime: "desc" },
      ],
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
      <AttendanceClient
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          employeeId: user.employeeId,
          designationTitle: user.designation.title,
          roleLevel: session.user.roleLevel,
        }}
        branch={branchData}
        todayAttendance={todayRecord
          ? {
            ...todayRecord,
            status: getAttendanceStatus(todayRecord.punchInTime, todayRecord.status),
          } as AttendanceRecordItem
          : null}
        historyRecords={historyRecords.map((record) => ({
          ...record,
          status: getAttendanceStatus(record.punchInTime, record.status),
        })) as AttendanceRecordItem[]}
      />
    );
}