"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  AttendanceType,
  LeaveStatus,
  RoleLevel,
  UserStatus,
} from "@prisma/client";
import type { Prisma } from "@prisma/client";
import {
  COMPANY_TIME_ZONE,
  getTodayDateBounds,
} from "@/lib/leave-approval-utils";
import {
  canExportPayrollReports,
  canViewPayrollReports,
  getPayrollReportUserScope,
} from "@/lib/report-access";
import {
  calculateExtraMinutes,
  calculateLateMinutes,
  formatDurationMinutes,
  formatExtraDuration,
  formatLateDuration,
  getAttendanceStatus,
} from "@/lib/attendance-time";

export type DatePreset = "Today" | "Yesterday" | "This Week" | "This Month" | "Last Month" | "Custom";

export interface ReportFilterInput {
  datePreset?: DatePreset;
  startDate?: string;
  endDate?: string;
  departmentId?: string;
  employeeName?: string;
  employeeId?: string;
  status?: string; // "ALL" | "PRESENT" | "ABSENT" | "ON_LEAVE" | "HALF_DAY" | "LATE" | "ON_DUTY"
  searchTerm?: string;
  clusterId?: string;
  branchId?: string;
  productId?: string;
}

export interface PayrollReportRow {
  id: string;
  sNo: number;
  date: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  branch: string;
  cluster: string;
  punchInTime: string;
  lateDuration: string;
  lateMinutes: number;
  punchInAddress: string;
  punchOutTime: string;
  extraDuration: string;
  extraMinutes: number;
  punchOutAddress: string;
  hoursWorked: string;
  attendanceType: string;
  status: string;
}

export interface ReportSummaryStats {
  totalRecords: number;
  totalPresent: number;
  totalLate: number;
  totalHalfDay: number;
  totalAbsent: number;
  totalOnLeave: number;
  totalExtraMinutes?: number;
  totalExtraFormatted?: string;
}

export interface PayrollEmployeeExtraSummary {
  employeeId: string;
  employeeName: string;
  department: string;
  totalExtraMinutes: number;
  totalExtra: string;
}

export interface PayrollExportResponse {
  success: boolean;
  csvData?: string;
  filename?: string;
  recordCount?: number;
  error?: string;
}

function escapeCsvField(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Calculates start and end timestamps based on date preset or custom range
 */
export async function calculateDateRange(filters: ReportFilterInput): Promise<{
  startUtc: Date;
  endUtc: Date;
}> {
  const now = new Date();
  const today = getTodayDateBounds(now).todayDateStr;

  const toUtcDate = (date: string, endOfDay = false) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("Invalid report date");
    }
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new Error("Invalid report date");
    }
    if (endOfDay) parsed.setUTCHours(23, 59, 59, 999);
    return parsed;
  };
  const shiftDate = (date: string, days: number) => {
    const shifted = toUtcDate(date);
    shifted.setUTCDate(shifted.getUTCDate() + days);
    return shifted.toISOString().slice(0, 10);
  };

  const preset = filters.datePreset || "This Month";
  let startDate: string;
  let endDate: string;

  if (preset === "Today") {
    startDate = today;
    endDate = today;
  } else if (preset === "Yesterday") {
    startDate = shiftDate(today, -1);
    endDate = startDate;
  } else if (preset === "This Week") {
    const weekday = toUtcDate(today).getUTCDay();
    const daysFromMonday = weekday === 0 ? -6 : 1 - weekday;
    startDate = shiftDate(today, daysFromMonday);
    endDate = shiftDate(startDate, 6);
  } else if (preset === "Last Month") {
    const currentMonthStart = `${today.slice(0, 7)}-01`;
    endDate = shiftDate(currentMonthStart, -1);
    startDate = `${endDate.slice(0, 7)}-01`;
  } else if (preset === "Custom") {
    if (!filters.startDate || !filters.endDate) {
      throw new Error("Both custom report dates are required");
    }
    startDate = filters.startDate;
    endDate = filters.endDate;
    if (startDate > endDate) throw new Error("Start Date cannot be after End Date");
  } else {
    startDate = `${today.slice(0, 7)}-01`;
    const firstOfNextMonth = toUtcDate(startDate);
    firstOfNextMonth.setUTCMonth(firstOfNextMonth.getUTCMonth() + 1);
    endDate = shiftDate(firstOfNextMonth.toISOString().slice(0, 10), -1);
  }

  const startUtc = toUtcDate(startDate);
  const endUtc = toUtcDate(endDate, true);

  return { startUtc, endUtc };
}

/**
 * Fetches attendance data based on customizable filters for reporting and UI preview
 */
export async function getPayrollReportData(
  filters: ReportFilterInput
): Promise<{
  success: boolean;
  rows?: PayrollReportRow[];
  summary?: ReportSummaryStats;
  employeeExtraSummaries?: PayrollEmployeeExtraSummary[];
  error?: string;
}> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !canViewPayrollReports(session.user)) {
      return { success: false, error: "Unauthorized to view attendance reports" };
    }

    const roleLevel = session.user.roleLevel;

    const { startUtc, endUtc } = await calculateDateRange(filters);

    // Build user filter conditions
    const userConditions: Prisma.UserWhereInput[] = [];
    const userScope = getPayrollReportUserScope(session.user);
    if (Object.keys(userScope).length > 0) {
      userConditions.push(userScope);
    }

    if (filters.departmentId && filters.departmentId !== "ALL") {
      userConditions.push({ departmentId: filters.departmentId });
    }

    if (filters.employeeName && filters.employeeName.trim()) {
      userConditions.push({
        name: {
          contains: filters.employeeName.trim(),
          mode: "insensitive",
        },
      });
    }

    if (filters.employeeId && filters.employeeId.trim()) {
      userConditions.push({
        employeeId: {
          contains: filters.employeeId.trim(),
          mode: "insensitive",
        },
      });
    }

    if (filters.productId && filters.productId !== "ALL") {
      userConditions.push({ productId: filters.productId });
    }

    if (filters.branchId && filters.branchId !== "ALL" && (roleLevel === RoleLevel.SUPER_ADMIN || roleLevel === RoleLevel.CLUSTER_MANAGER)) {
      userConditions.push({ branchId: filters.branchId });
    }

    if (filters.clusterId && filters.clusterId !== "ALL" && roleLevel === RoleLevel.SUPER_ADMIN) {
      userConditions.push({ branch: { is: { clusterId: filters.clusterId } } });
    }
    const userWhere: Prisma.UserWhereInput =
      userConditions.length > 0 ? { AND: userConditions } : {};

    // Determine query scoping for status
    const normalizedStatus = (filters.status || "ALL").toUpperCase();
    const shouldFetchAttendances = normalizedStatus !== "ON_LEAVE";
    const shouldFetchLeaves =
      normalizedStatus === "ALL" ||
      normalizedStatus === "ON_LEAVE" ||
      normalizedStatus === "ABSENT";

    // Attendance where clause
    const attendanceWhere: Prisma.AttendanceWhereInput = {
      date: {
        gte: startUtc,
        lte: endUtc,
      },
    };

    if (Object.keys(userWhere).length > 0) {
      attendanceWhere.user = { is: userWhere };
    }

    if (normalizedStatus === "ON_DUTY" && shouldFetchAttendances) {
      attendanceWhere.type = AttendanceType.ON_DUTY;
    }

    // Parallel fetch for attendances and leaves matching conditions
    const [attendances, leaves, activeUsers] = await Promise.all([
      shouldFetchAttendances
        ? prisma.attendance.findMany({
            where: attendanceWhere,
            include: {
              user: {
                include: {
                  department: true,
                  designation: true,
                  branch: {
                    include: {
                      cluster: true,
                    },
                  },
                  product: true,
                },
              },
            },
            orderBy: [{ date: "desc" }, { punchInTime: "asc" }],
          })
        : [],
      shouldFetchLeaves
        ? prisma.leaveRequest.findMany({
            where: {
              status: LeaveStatus.APPROVED,
              startDate: { lte: endUtc },
              endDate: { gte: startUtc },
              ...(Object.keys(userWhere).length > 0 ? { user: userWhere } : {}),
            },
            include: {
              user: {
                include: {
                  department: true,
                  designation: true,
                  branch: {
                    include: {
                      cluster: true,
                    },
                  },
                  product: true,
                },
              },
            },
            orderBy: { startDate: "desc" },
          })
        : [],
      // Only fetch active users if we need to detect absent days
      normalizedStatus === "ALL" || normalizedStatus === "ABSENT"
        ? prisma.user.findMany({
            where: {
              status: UserStatus.ACTIVE,
              ...(Object.keys(userWhere).length > 0 ? userWhere : {}),
            },
            include: {
              department: true,
              designation: true,
              branch: {
                include: {
                  cluster: true,
                },
              },
              product: true,
            },
          })
        : [],
    ]);

    const formatTime = (d: Date | null) =>
      d
        ? new Date(d).toLocaleTimeString("en-US", {
          timeZone: COMPANY_TIME_ZONE,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })
        : "N/A";

    let allRows: PayrollReportRow[] = [];

    // 1. Process Attendance Records
    for (const att of attendances) {
      const status = getAttendanceStatus(att.punchInTime, att.status);
      if (
        normalizedStatus !== "ALL" &&
        normalizedStatus !== "ON_LEAVE" &&
        normalizedStatus !== "ON_DUTY" &&
        status !== normalizedStatus
      ) {
        continue;
      }
      let hoursWorked = "0.00 hrs";
      if (att.punchInTime && att.punchOutTime) {
        const diffMs = att.punchOutTime.getTime() - att.punchInTime.getTime();
        const hrs = (diffMs / (1000 * 60 * 60)).toFixed(2);
        hoursWorked = `${hrs} hrs`;
      } else if (att.punchInTime) {
        hoursWorked = "In Progress";
      }

      const formattedDate = att.date.toISOString().split("T")[0];
      const lateMinutes = calculateLateMinutes(att.punchInTime);
      const lateDuration = formatLateDuration(att.punchInTime);
      const extraMinutes = calculateExtraMinutes(att.punchOutTime);
      const extraDuration = formatExtraDuration(att.punchOutTime);

      allRows.push({
        id: att.id,
        sNo: 0,
        date: formattedDate,
        employeeId: att.user.employeeId,
        employeeName: att.user.name,
        department: att.user.department?.name || "General / HQ",
        designation: att.user.designation?.title || "Staff",
        branch: att.user.branch?.name || "HQ / Central",
        cluster: att.user.branch?.cluster?.name || "HQ Central",
        punchInTime: formatTime(att.punchInTime),
        lateDuration,
        lateMinutes,
        punchInAddress: att.punchInAddress || "N/A",
        punchOutTime: formatTime(att.punchOutTime),
        extraDuration,
        extraMinutes,
        punchOutAddress: att.punchOutAddress || "N/A",
        hoursWorked,
        attendanceType: att.type,
        status,
      });
    }

    // 2. Process Approved Leaves (if applicable)
    if (shouldFetchLeaves && normalizedStatus !== "ABSENT") {
      for (const leave of leaves) {
        const startDay = new Date(Math.max(leave.startDate.getTime(), startUtc.getTime()));
        const endDay = new Date(Math.min(leave.endDate.getTime(), endUtc.getTime()));

        const iter = new Date(startDay);
        while (iter <= endDay) {
          const dateStr = iter.toISOString().split("T")[0];

          // Avoid duplicating if user already punched on that day
          const alreadyPunched = attendances.some(
            (a) => a.userId === leave.userId && a.date.toISOString().split("T")[0] === dateStr
          );

          if (!alreadyPunched) {
            allRows.push({
              id: `${leave.id}-${dateStr}`,
              sNo: 0,
              date: dateStr,
              employeeId: leave.user.employeeId,
              employeeName: leave.user.name,
              department: leave.user.department?.name || "General / HQ",
              designation: leave.user.designation?.title || "Staff",
              branch: leave.user.branch?.name || "HQ / Central",
              cluster: leave.user.branch?.cluster?.name || "HQ Central",
              punchInTime: "N/A",
              lateDuration: "--",
              lateMinutes: 0,
              punchInAddress: "N/A",
              punchOutTime: "N/A",
              extraDuration: "--",
              extraMinutes: 0,
              punchOutAddress: "N/A",
              hoursWorked: "0.00 hrs",
              attendanceType: "LEAVE",
              status: "ON_LEAVE",
            });
          }

          iter.setDate(iter.getDate() + 1);
        }
      }
    }

    // 3. Process Absent Records for past days if filtered by ABSENT or ALL
    if (normalizedStatus === "ABSENT" || normalizedStatus === "ALL") {
      const todayDate = getTodayDateBounds().todayDateStr;
      const nowUtc = new Date(`${todayDate}T00:00:00.000Z`);
      const capEndUtc = endUtc < nowUtc ? endUtc : nowUtc;
      const attendanceKeys = new Set(
        attendances.map(
          (attendance) =>
            `${attendance.userId}:${attendance.date.toISOString().slice(0, 10)}`
        )
      );
      const leaveKeys = new Set<string>();
      for (const leave of leaves) {
        const leaveStartKey = new Date(
          Math.max(leave.startDate.getTime(), startUtc.getTime())
        )
          .toISOString()
          .slice(0, 10);
        const leaveEndKey = new Date(
          Math.min(leave.endDate.getTime(), capEndUtc.getTime())
        )
          .toISOString()
          .slice(0, 10);
        const leaveDate = new Date(`${leaveStartKey}T00:00:00.000Z`);
        const leaveEndDate = new Date(`${leaveEndKey}T00:00:00.000Z`);
        while (leaveDate <= leaveEndDate) {
          leaveKeys.add(
            `${leave.userId}:${leaveDate.toISOString().slice(0, 10)}`
          );
          leaveDate.setUTCDate(leaveDate.getUTCDate() + 1);
        }
      }

      const iter = new Date(startUtc);
      while (iter <= capEndUtc) {
        // Skip Sundays as standard weekly off
        if (iter.getUTCDay() !== 0) {
          const curStr = iter.toISOString().slice(0, 10);

          for (const u of activeUsers) {
            const key = `${u.id}:${curStr}`;
            const hasAtt = attendanceKeys.has(key);
            const hasLeave = leaveKeys.has(key);

            if (!hasAtt && !hasLeave) {
              allRows.push({
                id: `absent-${u.id}-${curStr}`,
                sNo: 0,
                date: curStr,
                employeeId: u.employeeId,
                employeeName: u.name,
                department: u.department?.name || "General / HQ",
                designation: u.designation?.title || "Staff",
                branch: u.branch?.name || "HQ / Central",
                cluster: u.branch?.cluster?.name || "HQ Central",
                punchInTime: "N/A",
                lateDuration: "--",
                lateMinutes: 0,
                punchInAddress: "N/A",
                punchOutTime: "N/A",
                extraDuration: "--",
                extraMinutes: 0,
                punchOutAddress: "N/A",
                hoursWorked: "0.00 hrs",
                attendanceType: "REGULAR",
                status: "ABSENT",
              });
            }
          }
        }
        iter.setDate(iter.getDate() + 1);
      }
    }

    const searchTerm = filters.searchTerm?.trim().toLowerCase();
    if (searchTerm) {
      allRows = allRows.filter((row) =>
        [
          row.employeeName,
          row.employeeId,
          row.department,
          row.designation,
          row.date,
          row.status,
          row.branch,
        ].some((value) => value.toLowerCase().includes(searchTerm))
      );
    }

    // Sort combined rows by date descending, then employee name ascending
    allRows.sort((a, b) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return a.employeeName.localeCompare(b.employeeName);
    });

    // Assign 1-based sequential S.No
    allRows.forEach((r, idx) => {
      r.sNo = idx + 1;
    });

    // Aggregate Extra time per employee for Payroll integration (without duplicating entries)
    const extraByEmployee = new Map<string, { employeeId: string; employeeName: string; department: string; totalExtraMinutes: number }>();
    let totalExtraMinutes = 0;
    for (const row of allRows) {
      totalExtraMinutes += row.extraMinutes;
      const existing = extraByEmployee.get(row.employeeId);
      if (existing) {
        existing.totalExtraMinutes += row.extraMinutes;
      } else {
        extraByEmployee.set(row.employeeId, {
          employeeId: row.employeeId,
          employeeName: row.employeeName,
          department: row.department,
          totalExtraMinutes: row.extraMinutes,
        });
      }
    }

    const employeeExtraSummaries: PayrollEmployeeExtraSummary[] = Array.from(
      extraByEmployee.values()
    )
      .map((item) => ({
        ...item,
        totalExtra: formatDurationMinutes(item.totalExtraMinutes),
      }))
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));

    // Calculate summary statistics
    const summary: ReportSummaryStats = {
      totalRecords: allRows.length,
      totalPresent: allRows.filter((r) => r.status === "PRESENT").length,
      totalLate: allRows.filter((r) => r.status === "LATE").length,
      totalHalfDay: allRows.filter((r) => r.status === "HALF_DAY").length,
      totalAbsent: allRows.filter((r) => r.status === "ABSENT").length,
      totalOnLeave: allRows.filter((r) => r.status === "ON_LEAVE").length,
      totalExtraMinutes,
      totalExtraFormatted: formatDurationMinutes(totalExtraMinutes),
    };

    return { success: true, rows: allRows, summary, employeeExtraSummaries };
  } catch (error: unknown) {
    console.error("Failed to query attendance report data:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to generate attendance report",
    };
  }
}

/**
 * Server Action: Generates and returns a CSV formatted payload with UTF-8 BOM
 */
export async function exportPayrollCsvAction(
  filters: ReportFilterInput
): Promise<PayrollExportResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id || !canExportPayrollReports(session.user)) {
      return { success: false, error: "Unauthorized to export attendance reports" };
    }

    const reportRes = await getPayrollReportData(filters);
    if (!reportRes.success || !reportRes.rows) {
      return { success: false, error: reportRes.error || "Failed to retrieve attendance data" };
    }

    const headers = [
      "S.No",
      "Employee ID",
      "Employee Name",
      "Department",
      "Designation",
      "Date",
      "Check In",
      "Late",
      "Check Out",
      "Extra",
      "Working Hours",
      "Attendance Status",
      "Attendance Type",
      "Branch",
      "Cluster",
    ];

    const csvLines = [headers.map(escapeCsvField).join(",")];

    for (const row of reportRes.rows) {
      const line = [
        escapeCsvField(row.sNo),
        escapeCsvField(row.employeeId),
        escapeCsvField(row.employeeName),
        escapeCsvField(row.department),
        escapeCsvField(row.designation),
        escapeCsvField(row.date),
        escapeCsvField(row.punchInTime),
        escapeCsvField(row.lateDuration),
        escapeCsvField(row.punchOutTime),
        escapeCsvField(row.extraDuration),
        escapeCsvField(row.hoursWorked),
        escapeCsvField(row.status),
        escapeCsvField(row.attendanceType),
        escapeCsvField(row.branch),
        escapeCsvField(row.cluster),
      ];
      csvLines.push(line.join(","));
    }

    // Prepend UTF-8 BOM (\uFEFF) so Excel opens UTF-8 encoded text cleanly
    const csvContent = "\uFEFF" + csvLines.join("\r\n");
    const dateStamp = new Date().toISOString().split("T")[0];
    const filename = `Attendance_Report_${dateStamp}.csv`;

    return {
      success: true,
      csvData: csvContent,
      filename,
      recordCount: reportRes.rows.length,
    };
  } catch (err: unknown) {
    console.error("Export attendance CSV failed:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to export CSV",
    };
  }
}
