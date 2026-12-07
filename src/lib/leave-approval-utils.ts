import { RoleLevel } from "@prisma/client";

/**
 * Standardized approval level types supported by the leave approval workflow.
 */
export type LeaveApprovalLevel =
  | "Level 1"
  | "Level 2"
  | "Manager"
  | "HR"
  | "Super Admin";

export interface ApproverContext {
  roleLevel?: RoleLevel | string | null;
  designationTitle?: string | null;
  appRoleName?: string | null;
  isDeptHead?: boolean;
}

/**
 * Determines the exact approval level for an approver based on role hierarchy,
 * designation title, and custom permissions.
 */
export function determineApprovalLevel(
  approver: ApproverContext,
  overrideLevel?: string | null
): string {
  // If an explicit valid override is passed, respect and normalize it
  if (overrideLevel && typeof overrideLevel === "string" && overrideLevel.trim()) {
    const norm = overrideLevel.trim().toLowerCase();
    if (norm === "level 1" || norm === "level1" || norm === "l1") return "Level 1";
    if (norm === "level 2" || norm === "level2" || norm === "l2") return "Level 2";
    if (norm === "manager" || norm === "mgmt") return "Manager";
    if (norm === "hr" || norm === "hr manager" || norm === "human resources") return "HR";
    if (norm === "super admin" || norm === "admin" || norm === "executive") return "Super Admin";
    return overrideLevel.trim();
  }

  const title = (approver.designationTitle || "").toLowerCase();
  const roleName = (approver.appRoleName || "").toLowerCase();
  const roleLevel = approver.roleLevel;

  // 1. Explicit Level 1 indicators
  if (
    title.includes("level 1") ||
    title.includes("level-1") ||
    title.includes("l1") ||
    roleName.includes("level 1") ||
    roleName.includes("l1")
  ) {
    return "Level 1";
  }

  // 2. Explicit Level 2 indicators
  if (
    title.includes("level 2") ||
    title.includes("level-2") ||
    title.includes("l2") ||
    roleName.includes("level 2") ||
    roleName.includes("l2")
  ) {
    return "Level 2";
  }

  // 3. HR checks (HR Manager, HR Executive, HR Specialist, etc.)
  if (
    title.includes("hr manager") ||
    title.includes("human resource") ||
    roleName.includes("hr manager") ||
    title.startsWith("hr ") ||
    title.endsWith(" hr") ||
    title === "hr" ||
    roleName === "hr"
  ) {
    return "HR";
  }

  // 4. Super Admin / Executive
  if (
    roleLevel === RoleLevel.SUPER_ADMIN ||
    title.includes("super admin") ||
    roleName.includes("super admin")
  ) {
    return "Super Admin";
  }

  // 5. Branch Manager -> Default Level 1
  if (roleLevel === RoleLevel.BRANCH_MANAGER || title.includes("branch manager")) {
    return "Level 1";
  }

  // 6. Cluster Manager -> Default Level 2
  if (roleLevel === RoleLevel.CLUSTER_MANAGER || title.includes("cluster manager")) {
    return "Level 2";
  }

  // 7. Department Head -> Level 2
  if (approver.isDeptHead || title.includes("department head") || title.includes("head of")) {
    return "Level 2";
  }

  // 8. General Manager
  if (title.includes("manager") || roleName.includes("manager")) {
    return "Manager";
  }

  // Default fallback for staff approvers with approval rights
  return "Level 1";
}

/**
 * Returns date boundary range covering today in Asia/Kolkata timezone (IST, UTC+05:30),
 * ensuring pure database date-based evaluation that resets automatically at midnight IST.
 */
export const COMPANY_TIME_ZONE = "Asia/Kolkata";

export function getTodayDateBounds(now = new Date(), timeZone = COMPANY_TIME_ZONE) {
  // Format current date in Asia/Kolkata, e.g. "2026-11-25"
  const kolkataFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const todayDateStr = kolkataFormatter.format(now); // "YYYY-MM-DD"

  // Exact start and end of the day in Asia/Kolkata (IST = UTC+05:30)
  const queryStart = new Date(`${todayDateStr}T00:00:00.000+05:30`);
  const queryEnd = new Date(`${todayDateStr}T23:59:59.999+05:30`);

  /**
   * Evaluates if a given date/timestamp occurred today in Asia/Kolkata.
   */
  const isToday = (dateInput: Date | string | null | undefined): boolean => {
    if (!dateInput) return false;
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return false;

    // Check if timestamp falls within the Asia/Kolkata calendar day window
    return d.getTime() >= queryStart.getTime() && d.getTime() <= queryEnd.getTime();
  };

  return {
    todayDateStr,
    queryStart,
    queryEnd,
    isToday,
  };
}
