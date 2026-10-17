"use server";

import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";

export interface ReportFilterInput {
  startDate?: string;
  endDate?: string;
  clusterId?: string;
  branchId?: string;
  productId?: string;
}

export interface PayrollReportRow {
  id: string;
  date: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  product: string;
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
 * Fetches attendance data based on filters for reporting and UI preview
 */
export async function getPayrollReportData(
  filters: ReportFilterInput
): Promise<{ success: boolean; rows?: PayrollReportRow[]; error?: string }> {
  try {
    let session: any = null;
    try {
      session = await getServerSession(authOptions);
    } catch {
      // Outside request scope fallback (CLI scripts/workers)
    }

    const roleLevel = session?.user?.roleLevel || RoleLevel.SUPER_ADMIN;

    // Date range normalization
    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const startDate = filters.startDate ? new Date(filters.startDate) : defaultStart;
    const endDate = filters.endDate ? new Date(filters.endDate) : defaultEnd;
    endDate.setHours(23, 59, 59, 999);

    // Build Prisma where clause
    const whereClause: any = {
      date: {
        gte: new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()),
        lte: new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()),
      },
    };

    // Role-based scoping
    const userWhere: any = {};
    if (roleLevel === RoleLevel.CLUSTER_MANAGER) {
      const clusterId = session.user.clusterId;
      if (clusterId) {
        userWhere.branch = { clusterId };
      }
    } else if (roleLevel === RoleLevel.BRANCH_MANAGER || roleLevel === RoleLevel.BRANCH_STAFF) {
      if (session.user.branchId) {
        userWhere.branchId = session.user.branchId;
      }
    }

    // Explicit UI filter overrides (if permitted)
    if (filters.clusterId && roleLevel === RoleLevel.SUPER_ADMIN) {
      userWhere.branch = { ...(userWhere.branch || {}), clusterId: filters.clusterId };
    }

    if (filters.branchId && (roleLevel === RoleLevel.SUPER_ADMIN || roleLevel === RoleLevel.CLUSTER_MANAGER)) {
      userWhere.branchId = filters.branchId;
    }

    if (filters.productId) {
      userWhere.productId = filters.productId;
    }

    if (Object.keys(userWhere).length > 0) {
      whereClause.user = userWhere;
    }

    const attendances = await prisma.attendance.findMany({
      where: whereClause,
      include: {
        user: {
          include: {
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
    });

    const rows: PayrollReportRow[] = attendances.map((att) => {
      let hoursWorked = "0.00 hrs";
      if (att.punchInTime && att.punchOutTime) {
        const diffMs = att.punchOutTime.getTime() - att.punchInTime.getTime();
        const hrs = (diffMs / (1000 * 60 * 60)).toFixed(2);
        hoursWorked = `${hrs} hrs`;
      } else if (att.punchInTime) {
        hoursWorked = "In Progress";
      }

      const formattedDate = att.date.toISOString().split("T")[0];
      const formatTime = (d: Date | null) =>
        d
          ? new Date(d).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            })
          : "N/A";

      return {
        id: att.id,
        date: formattedDate,
        employeeId: att.user.employeeId,
        employeeName: att.user.name,
        designation: att.user.designation.title,
        product: att.user.product?.name ?? "General / Unassigned",
        branch: att.user.branch?.name ?? "HQ / Unassigned",
        cluster: att.user.branch?.cluster?.name ?? "HQ Central",
        punchInTime: formatTime(att.punchInTime),
        punchInAddress: att.punchInAddress || "N/A",
        punchOutTime: formatTime(att.punchOutTime),
        punchOutAddress: att.punchOutAddress || "N/A",
        hoursWorked,
        attendanceType: att.type,
        status: att.status,
      };
    });

    return { success: true, rows };
  } catch (error: any) {
    console.error("Failed to query payroll report data:", error);
    return { success: false, error: error?.message || "Failed to generate report" };
  }
}

/**
 * Server Action: Generates and returns a CSV formatted payload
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
      "Date",
      "Employee ID",
      "Employee Name",
      "Designation",
      "Product",
      "Branch",
      "Cluster",
      "Punch In Time",
      "Punch In Address",
      "Punch Out Time",
      "Punch Out Address",
      "Hours Worked",
      "Attendance Type",
      "Status",
    ];

    const csvLines = [headers.map(escapeCsvField).join(",")];

    for (const row of reportRes.rows) {
      const line = [
        escapeCsvField(row.date),
        escapeCsvField(row.employeeId),
        escapeCsvField(row.employeeName),
        escapeCsvField(row.designation),
        escapeCsvField(row.product),
        escapeCsvField(row.branch),
        escapeCsvField(row.cluster),
        escapeCsvField(row.punchInTime),
        escapeCsvField(row.punchInAddress),
        escapeCsvField(row.punchOutTime),
        escapeCsvField(row.punchOutAddress),
        escapeCsvField(row.hoursWorked),
        escapeCsvField(row.attendanceType),
        escapeCsvField(row.status),
      ];
      csvLines.push(line.join(","));
    }

    const csvContent = csvLines.join("\r\n");
    const dateStamp = new Date().toISOString().split("T")[0];
    const filename = `hrms-payroll-attendance-${dateStamp}.csv`;

    return {
      success: true,
      csvData: csvContent,
      filename,
      recordCount: reportRes.rows.length,
    };
  } catch (err: any) {
    console.error("Export payroll CSV failed:", err);
    return { success: false, error: err?.message || "Failed to export CSV" };
  }
}
