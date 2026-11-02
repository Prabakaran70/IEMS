import { RoleLevel } from "@prisma/client";
import { DefaultSession, DefaultUser } from "next-auth";
import "next-auth/jwt";

export interface AppRoleSession {
  id: string;
  name: string;
  canViewEmployees: boolean;
  canCreateEmployees: boolean;
  canEditEmployees: boolean;
  canDeleteEmployees: boolean;

  canViewBranches: boolean;
  canCreateBranches: boolean;
  canEditBranches: boolean;
  canDeleteBranches: boolean;

  canViewAttendance: boolean;
  canExportAttendance: boolean;
  scopeAttendanceAll: boolean;

  canViewLeaves: boolean;
  canApproveLeaves: boolean;
  scopeLeavesAll: boolean;

  canViewOnDuty: boolean;
  canApproveOnDuty: boolean;
  scopeOnDutyAll: boolean;

  canViewReports: boolean;
  canExportReports: boolean;

  canManageRoles: boolean;
  canManageDepartments: boolean;

  canViewAssets: boolean;
  canRequestAssets: boolean;
  canApproveL1Assets: boolean;
  canApproveL2Assets: boolean;
  canManageAssetPayments: boolean;
  canManageInventory: boolean;
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      employeeId: string;
      roleLevel: RoleLevel;
      designationTitle: string;
      isPrimarySuperAdmin?: boolean;
      branchId: string | null;
      clusterId: string | null;
      productId: string | null;
      departmentId?: string | null;
      departmentName?: string | null;
      appRole?: AppRoleSession | null;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id: string;
    employeeId: string;
    roleLevel: RoleLevel;
    designationTitle: string;
    isPrimarySuperAdmin?: boolean;
    branchId: string | null;
    clusterId: string | null;
    productId: string | null;
    departmentId?: string | null;
    departmentName?: string | null;
    appRole?: AppRoleSession | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    employeeId: string;
    roleLevel: RoleLevel;
    designationTitle: string;
    isPrimarySuperAdmin?: boolean;
    branchId: string | null;
    clusterId: string | null;
    productId: string | null;
    departmentId?: string | null;
    departmentName?: string | null;
    appRole?: AppRoleSession | null;
  }
}
