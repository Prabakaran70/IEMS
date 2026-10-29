import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { RoleLevel } from "@prisma/client";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Enterprise Credentials",
      credentials: {
        identifier: { label: "Email or Employee ID", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.identifier || !credentials?.password) {
          throw new Error("Please enter your email or employee ID and password");
        }

        const identifier = credentials.identifier.trim();
        const lowerIdentifier = identifier.toLowerCase();

        // Check if identifier is an alias for Super Admin login
        const isSuperAdminAlias =
          lowerIdentifier === "admin@company.com" ||
          lowerIdentifier === "superadmin@company.com" ||
          lowerIdentifier === "admin" ||
          lowerIdentifier === "superadmin" ||
          identifier.toUpperCase() === "EMP-001";

        // Search user by email or employee ID (case insensitive for email)
        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: { equals: identifier, mode: "insensitive" } },
              { employeeId: { equals: identifier } },
              ...(isSuperAdminAlias
                ? [
                    { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
                    { employeeId: "EMP-001" },
                  ]
                : []),
            ],
          },
          include: {
            designation: true,
            appRole: true,
            department: true,
            managedDepartment: true,
            branch: {
              include: {
                cluster: true,
              },
            },
            managedCluster: true,
            managedBranch: true,
          },
        });

        if (!user) {
          throw new Error("No active user account found with provided credentials");
        }

        if (user.status === "INACTIVE") {
          throw new Error("Account has been deactivated. Please contact your HR administrator");
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );

        if (!isPasswordValid) {
          throw new Error("Invalid credentials provided");
        }

        // Determine cluster ID: either from assigned branch or directly managed cluster
        const resolvedClusterId =
          user.branch?.clusterId ?? user.managedCluster?.id ?? null;
        const resolvedBranchId =
          user.branchId ?? user.managedBranch?.id ?? null;
        const resolvedDepartmentId =
          user.departmentId ?? user.managedDepartment?.id ?? null;
        const resolvedDepartmentName =
          user.department?.name ?? user.managedDepartment?.name ?? null;

        // Super Admin guarantees 100% permissions across all modules
        const effectiveAppRole =
          user.designation.roleLevel === RoleLevel.SUPER_ADMIN
            ? {
                ...(user.appRole || {}),
                id: user.appRole?.id || "super-admin-role",
                name: "Super Admin",
                canViewEmployees: true,
                canCreateEmployees: true,
                canEditEmployees: true,
                canDeleteEmployees: true,
                canViewBranches: true,
                canCreateBranches: true,
                canEditBranches: true,
                canDeleteBranches: true,
                canViewAttendance: true,
                canExportAttendance: true,
                scopeAttendanceAll: true,
                canViewLeaves: true,
                canApproveLeaves: true,
                scopeLeavesAll: true,
                canViewOnDuty: true,
                canApproveOnDuty: true,
                scopeOnDutyAll: true,
                canViewReports: true,
                canExportReports: true,
                canManageRoles: true,
                canManageDepartments: true,
                canViewAssets: true,
                canRequestAssets: true,
                canApproveL1Assets: true,
                canApproveL2Assets: true,
                canManageAssetPayments: true,
                canManageInventory: true,
              }
            : user.appRole || null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          employeeId: user.employeeId,
          roleLevel: user.designation.roleLevel,
          designationTitle: user.designation.title,
          branchId: resolvedBranchId,
          clusterId: resolvedClusterId,
          departmentId: resolvedDepartmentId,
          departmentName: resolvedDepartmentName,
          productId: user.productId,
          appRole: effectiveAppRole,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.employeeId = user.employeeId;
        token.roleLevel = user.roleLevel as RoleLevel;
        token.designationTitle = user.designationTitle;
        token.branchId = user.branchId;
        token.clusterId = user.clusterId;
        token.departmentId = user.departmentId;
        token.departmentName = user.departmentName;
        token.productId = user.productId;
        token.appRole = user.appRole || null;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id;
        session.user.employeeId = token.employeeId;
        session.user.roleLevel = token.roleLevel;
        session.user.designationTitle =
          token.roleLevel === RoleLevel.SUPER_ADMIN
            ? "Super Admin / Executive"
            : token.designationTitle;
        session.user.branchId = token.branchId;
        session.user.clusterId = token.clusterId;
        session.user.departmentId = token.departmentId;
        session.user.departmentName = token.departmentName;
        session.user.productId = token.productId;
        session.user.appRole = token.appRole || null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || "enterprise-hrms-production-secret-key-phase1-super-secure",
};
