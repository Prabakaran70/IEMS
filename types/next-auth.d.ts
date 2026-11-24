import { RoleLevel } from "@prisma/client";
import { DefaultSession, DefaultUser } from "next-auth";
import "next-auth/jwt";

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
  }
}
