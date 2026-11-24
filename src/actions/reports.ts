"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AttendanceStatus, AttendanceType, LeaveStatus, RoleLevel, UserStatus } from "@prisma/client";

export type DatePreset = "Today" | "Yesterday" | "This Week" | "This Month" | "Last Month" | "Custom";

export interface ReportFilterInput {
  datePreset?: DatePreset;
  startDate?: string;
  endDate?: string;
  departmentId?: string;
  employeeName?: string;
  employeeId?: string;
  status?: string; // "ALL" | "PRESENT" | "ABSENT" | "ON_LEAVE" | "HALF_DAY" | "LATE" | "ON_DUTY"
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
  punchInAddress: string;
  punchOutTime: string;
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
  startDateTime: Date;
  endDateTime: Date;
  startUtc: Date;
  endUtc: Date;
}> {
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();

  let startDateTime: Date;
  let endDateTime: Date;

  const preset = filters.datePreset || "This Month";

  if (preset === "Today") {
    startDateTime = new Date(todayY, todayM, todayD, 0, 0, 0, 0);
    endDateTime = new Date(todayY, todayM, todayD, 23, 59, 59, 999);
  } else if (preset === "Yesterday") {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yy = yest.getFullYear();
    const ym = yest.getMonth();
    const yd = yest.getDate();
    startDateTime = new Date(yy, ym, yd, 0, 0, 0, 0);
    endDateTime = new Date(yy, ym, yd, 23, 59, 59, 999);
  } else if (preset === "This Week") {
    const d = new Date(now);
    const diff = d.getDay() === 0 ? -6 : 1 - d.getDay();
    const mon = new Date(d);
    mon.setDate(d.getDate() + diff);
    startDateTime = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate(), 0, 0, 0, 0);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    endDateTime = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate(), 23, 59, 59, 999);
  } else if (preset === "Last Month") {
    const prevM = todayM === 0 ? 11 : todayM - 1;
    const prevY = todayM === 0 ? todayY - 1 : todayY;
    startDateTime = new Date(prevY, prevM, 1, 0, 0, 0, 0);
    const prevLastDay = new Date(prevY, prevM + 1, 0).getDate();
    endDateTime = new Date(prevY, prevM, prevLastDay, 23, 59, 59, 999);
  } else if (preset === "Custom" && filters.startDate && filters.endDate) {
    const [sy, sm, sd] = filters.startDate.split("-").map(Number);
    const [ey, em, ed] = filters.endDate.split("-").map(Number);
    startDateTime = new Date(sy, sm - 1, sd, 0, 0, 0, 0);
    endDateTime = new Date(ey, em - 1, ed, 23, 59, 59, 999);
  } else {
    // Default "This Month"
    startDateTime = new Date(todayY, todayM, 1, 0, 0, 0, 0);
    const lastDay = new Date(todayY, todayM + 1, 0).getDate();
    endDateTime = new Date(todayY, todayM, lastDay, 23, 59, 59, 999);
  }

  const startUtc = new Date(Date.UTC(startDateTime.getFullYear(), startDateTime.getMonth(), startDateTime.getDate()));
  const endUtc = new Date(Date.UTC(endDateTime.getFullYear(), endDateTime.getMonth(), endDateTime.getDate(), 23, 59, 59, 999));

  return { startDateTime, endDateTime, startUtc, endUtc };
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
  error?: string;
}> {
  try {
    let session: any = null;
    try {
      session = await getServerSession(authOptions);
    } catch {
      // Outside request scope fallback
    }

    const roleLevel = session?.user?.roleLevel || RoleLevel.SUPER_ADMIN;

    const { startUtc, endUtc, startDateTime, endDateTime } = await calculateDateRange(filters);

    // Build user filter conditions
    const userWhere: any = {};

    if (filters.departmentId && filters.departmentId !== "ALL") {
      userWhere.departmentId = filters.departmentId;
    }

    if (filters.employeeName && filters.employeeName.trim()) {
      userWhere.name = {
        contains: filters.employeeName.trim(),
        mode: "insensitive",
      };
    }

    if (filters.employeeId && filters.employeeId.trim()) {
      userWhere.employeeId = {
        contains: filters.employeeId.trim(),
        mode: "insensitive",
      };
    }

    if (filters.productId && filters.productId !== "ALL") {
      userWhere.productId = filters.productId;
    }

    if (filters.branchId && filters.branchId !== "ALL" && (roleLevel === RoleLevel.SUPER_ADMIN || roleLevel === RoleLevel.CLUSTER_MANAGER)) {
      userWhere.branchId = filters.branchId;
    }

    if (filters.clusterId && filters.clusterId !== "ALL" && roleLevel === RoleLevel.SUPER_ADMIN) {
      userWhere.branch = { ...(userWhere.branch || {}), clusterId: filters.clusterId };
    }

    if (roleLevel === RoleLevel.CLUSTER_MANAGER && session?.user?.clusterId) {
      userWhere.branch = { ...(userWhere.branch || {}), clusterId: session.user.clusterId };
    } else if (roleLevel === RoleLevel.BRANCH_MANAGER && session?.user?.branchId) {
      userWhere.branchId = session.user.branchId;
    }

    // Determine query scoping for status
    const normalizedStatus = (filters.status || "ALL").toUpperCase();
    const shouldFetchAttendances = normalizedStatus !== "ON_LEAVE";
    const shouldFetchLeaves = normalizedStatus === "ALL" || normalizedStatus === "ON_LEAVE";

    // Attendance where clause
    const attendanceWhere: any = {
      date: {
        gte: startUtc,
        lte: endUtc,
      },
    };

    if (Object.keys(userWhere).length > 0) {
      attendanceWhere.user = userWhere;
    }

    if (normalizedStatus !== "ALL" && shouldFetchAttendances) {
      if (normalizedStatus === "PRESENT") {
        attendanceWhere.status = AttendanceStatus.PRESENT;
      } else if (normalizedStatus === "LATE") {
        attendanceWhere.status = AttendanceStatus.LATE;
      } else if (normalizedStatus === "HALF_DAY") {
        attendanceWhere.status = AttendanceStatus.HALF_DAY;
      } else if (normalizedStatus === "ABSENT") {
        attendanceWhere.status = AttendanceStatus.ABSENT;
      } else if (normalizedStatus === "ON_DUTY") {
        attendanceWhere.type = AttendanceType.ON_DUTY;
      }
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
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })
        : "N/A";

    const allRows: PayrollReportRow[] = [];

    // 1. Process Attendance Records
    for (const att of attendances) {
      let hoursWorked = "0.00 hrs";
      if (att.punchInTime && att.punchOutTime) {
        const diffMs = att.punchOutTime.getTime() - att.punchInTime.getTime();
        const hrs = (diffMs / (1000 * 60 * 60)).toFixed(2);
        hoursWorked = `${hrs} hrs`;
      } else if (att.punchInTime) {
        hoursWorked = "In Progress";
      }

      const formattedDate = att.date.toISOString().split("T")[0];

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
        punchInAddress: att.punchInAddress || "N/A",
        punchOutTime: formatTime(att.punchOutTime),
        punchOutAddress: att.punchOutAddress || "N/A",
        hoursWorked,
        attendanceType: att.type,
        status: att.status,
      });
    }

    // 2. Process Approved Leaves (if applicable)
    if (shouldFetchLeaves) {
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
              punchInAddress: "N/A",
              punchOutTime: "N/A",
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
    if (normalizedStatus === "ABSENT") {
      const now = new Date();
      const nowUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
      const capEndUtc = endUtc < nowUtc ? endUtc : nowUtc;

      const iter = new Date(startUtc);
      while (iter <= capEndUtc) {
        // Skip Sundays as standard weekly off
        if (iter.getUTCDay() !== 0) {
          const curStr = iter.toISOString().split("T")[0];

          for (const u of activeUsers) {
            const hasAtt = attendances.some(
              (a) => a.userId === u.id && a.date.toISOString().split("T")[0] === curStr
            );
            const hasLeave = leaves.some((l) => {
              const lStart = l.startDate.toISOString().split("T")[0];
              const lEnd = l.endDate.toISOString().split("T")[0];
              return l.userId === u.id && curStr >= lStart && curStr <= lEnd;
            });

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
                punchInAddress: "N/A",
                punchOutTime: "N/A",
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

    // Calculate summary statistics
    const summary: ReportSummaryStats = {
      totalRecords: allRows.length,
      totalPresent: allRows.filter((r) => r.status === "PRESENT").length,
      totalLate: allRows.filter((r) => r.status === "LATE").length,
      totalHalfDay: allRows.filter((r) => r.status === "HALF_DAY").length,
      totalAbsent: allRows.filter((r) => r.status === "ABSENT").length,
      totalOnLeave: allRows.filter((r) => r.status === "ON_LEAVE").length,
    };

    return { success: true, rows: allRows, summary };
  } catch (error: any) {
    console.error("Failed to query attendance report data:", error);
    return { success: false, error: error?.message || "Failed to generate attendance report" };
  }
}

/**
 * Server Action: Generates and returns a CSV formatted payload with UTF-8 BOM
 */
export async function exportPayrollCsvAction(
  filters: ReportFilterInput
): Promise<PayrollExportResponse> {
  try {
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
      "Check Out",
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
        escapeCsvField(row.punchOutTime),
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
  } catch (err: any) {
    console.error("Export attendance CSV failed:", err);
    return { success: false, error: err?.message || "Failed to export CSV" };
  }
}
