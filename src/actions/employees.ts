"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel, UserStatus } from "@prisma/client";
import { requireHRManagementSession, ActionResponse } from "@/lib/action-utils";
import { createEmployeeSchema, ImportEmployeeInput } from "@/lib/employee-schema";
import { getNextEmployeeId } from "@/lib/super-admin-provisioning";
import { getEffectiveRoleLevel, parseAssignableRoleLevelInput } from "@/lib/role-level";

const updateEmployeeSchema = z.object({
  id: z.string().min(1, "User ID is required"),
  name: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  email: z
    .string()
    .email("Please provide a valid email address")
    .transform((val) => val.trim().toLowerCase()),
  phone: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  designationId: z.string().min(1, "Designation is required"),
  roleLevel: z.enum([RoleLevel.STAFF, RoleLevel.MANAGER, RoleLevel.BRANCH_MANAGER], {
    required_error: "Role is required",
    invalid_type_error: "Please select a valid Role (Staff, Manager, or Branch Manager)",
  }),
  workLocation: z.enum(["HEAD_OFFICE", "ADMIN_OFFICE", "BRANCH"]).optional().default("BRANCH"),
  departmentId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  appRoleId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  branchId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  clusterId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  productId: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  status: z.nativeEnum(UserStatus).default(UserStatus.ACTIVE),
});

export async function createEmployeeAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canCreateEmployees");

    const parsed = createEmployeeSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const {
      name,
      employeeId,
      email,
      personalEmail,
      phone,
      personalPhone,
      password,
      designationId,
      roleLevel,
      departmentId,
      appRoleId,
      workLocation,
      branchId,
      clusterId,
      productId,
      status,
    } = parsed.data;

    const isHeadOffice = workLocation === "HEAD_OFFICE";
    const effectiveBranchId = isHeadOffice ? null : branchId;

    // Check unique employeeId
    const existingEmpId = await prisma.user.findUnique({
      where: { employeeId },
    });
    if (existingEmpId) {
      return {
        success: false,
        error: `Employee ID "${employeeId}" is already taken`,
        fieldErrors: { employeeId: "This Employee ID is already registered" },
      };
    }

    // Check unique corporate email if provided
    if (email) {
      const existingEmail = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      });
      if (existingEmail) {
        return {
          success: false,
          error: `Corporate email address "${email}" is already registered`,
          fieldErrors: { email: "This corporate email address is already in use" },
        };
      }
    }

    // Check unique personal email
    if (personalEmail) {
      const existingPersonalEmail = await prisma.user.findFirst({
        where: { email: { equals: personalEmail, mode: "insensitive" } },
      });
      if (existingPersonalEmail) {
        return {
          success: false,
          error: `Personal email address "${personalEmail}" is already registered`,
          fieldErrors: { personalEmail: "This personal email address is already in use" },
        };
      }
    }

    // Retrieve Designation to enforce hierarchy constraints
    const designation = await prisma.designation.findUnique({
      where: { id: designationId },
    });
    if (!designation) {
      return {
        success: false,
        error: "Selected designation does not exist",
        fieldErrors: { designationId: "Invalid designation" },
      };
    }

    // Security Safeguard: Prevent creating Super Admin accounts through standard employee onboarding
    if (
      designation.roleLevel === RoleLevel.SUPER_ADMIN ||
      (roleLevel as RoleLevel) === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error: "Security Policy: Super Admin accounts cannot be created through employee onboarding. Use initial setup or Super Admin Management.",
        fieldErrors: {
          designationId: "Super Admin authority cannot be assigned via standard onboarding",
        },
      };
    }

    const effectiveRoleLevel = roleLevel as RoleLevel;

    // Prevent assigning the system Super Admin AppRole
    if (appRoleId) {
      const targetRole = await prisma.appRole.findUnique({ where: { id: appRoleId } });
      if (targetRole && (targetRole.name.toLowerCase() === "super admin" || targetRole.isSystem)) {
        return {
          success: false,
          error: "Security Policy: The master Super Admin role cannot be assigned through standard employee onboarding.",
          fieldErrors: {
            appRoleId: "Super Admin role is reserved for enterprise governance",
          },
        };
      }
    }

    // Validate Branch or Cluster requirement based on workLocation & roleLevel
    // Admin Office always requires an Assigned Branch; Head Office / Corporate Dept branch assignment is optional
    if (
        workLocation === "ADMIN_OFFICE" ||
        (!isHeadOffice &&
          (effectiveRoleLevel === RoleLevel.BRANCH_MANAGER ||
            effectiveRoleLevel === RoleLevel.MANAGER ||
            effectiveRoleLevel === RoleLevel.STAFF ||
            effectiveRoleLevel === RoleLevel.BRANCH_STAFF) &&
          !departmentId)
      ) {
      if (!effectiveBranchId) {
        return {
          success: false,
          error:
            workLocation === "ADMIN_OFFICE"
              ? "Assigned Branch is required for Admin Office placement"
              : "Branch assignment is mandatory for branch personnel",
          fieldErrors: {
            branchId:
              workLocation === "ADMIN_OFFICE"
                ? "Assigned Branch is required for Admin Office"
                : "Branch is required for branch managers and staff",
          },
        };
      }
      const branchExists = await prisma.branch.findUnique({
        where: { id: effectiveBranchId },
      });
      if (!branchExists) {
        return {
          success: false,
          error: "Selected branch does not exist",
          fieldErrors: { branchId: "Invalid branch selected" },
        };
      }
    } else if (effectiveRoleLevel === RoleLevel.CLUSTER_MANAGER) {
      if (!clusterId) {
        return {
          success: false,
          error: "Cluster assignment is mandatory for cluster managers",
          fieldErrors: {
            clusterId: "Cluster is required for cluster managers",
          },
        };
      }
      const clusterExists = await prisma.cluster.findUnique({
        where: { id: clusterId },
      });
      if (!clusterExists) {
        return {
          success: false,
          error: "Selected cluster does not exist",
          fieldErrors: { clusterId: "Invalid cluster selected" },
        };
      }
    }

    // If Product is selected, verify product exists
    if (productId) {
      const prodExists = await prisma.product.findUnique({
        where: { id: productId },
      });
      if (!prodExists) {
        return {
          success: false,
          error: "Selected product does not exist",
          fieldErrors: { productId: "Invalid product selected" },
        };
      }
    }

    const passwordHash = await bcrypt.hash(password || "Password123!", 10);

    const user = await prisma.$transaction(async (tx) => {
      const effectiveEmail = email || personalEmail;
      const effectivePhone = personalPhone
        ? personalPhone.replace(/\D/g, "")
        : phone
          ? phone.replace(/\D/g, "")
          : null;

      const newUser = await tx.user.create({
        data: {
          employeeId,
          name,
          email: effectiveEmail,
          phone: effectivePhone,
          passwordHash,
          designationId,
          roleLevel: effectiveRoleLevel,
          departmentId: departmentId || null,
          appRoleId: appRoleId || null,
          branchId: effectiveBranchId || null,
          productId:
          workLocation === "ADMIN_OFFICE"
          ? productId || null
          : !isHeadOffice &&
            (effectiveRoleLevel === RoleLevel.STAFF ||
              effectiveRoleLevel === RoleLevel.BRANCH_STAFF ||
              effectiveRoleLevel === RoleLevel.MANAGER)
            ? productId
            : null,
        status,
      },
      });

    // If Cluster Manager and cluster currently has no manager, assign them
    if (effectiveRoleLevel === RoleLevel.CLUSTER_MANAGER && clusterId) {
      const cluster = await tx.cluster.findUnique({
        where: { id: clusterId },
      });
      if (cluster && !cluster.clusterManagerId) {
        await tx.cluster.update({
          where: { id: clusterId },
          data: { clusterManagerId: newUser.id },
        });
      }
    }

    // If Branch Manager and branch has no manager, assign them
    if (!isHeadOffice && effectiveRoleLevel === RoleLevel.BRANCH_MANAGER && effectiveBranchId) {
      const branch = await tx.branch.findUnique({
        where: { id: effectiveBranchId },
      });
      if (branch && !branch.branchManagerId) {
        await tx.branch.update({
          where: { id: effectiveBranchId },
          data: { branchManagerId: newUser.id },
        });
      }
    }

    // Safely persist extended onboarding details in system_settings if table exists
    try {
      const extendedProfile = {
        dob: parsed.data.dob || null,
        pob: parsed.data.pob || null,
        gender: parsed.data.gender || null,
        nationality: parsed.data.nationality || null,
        governmentIdType: parsed.data.governmentIdType || null,
        governmentIdNumber: parsed.data.governmentIdNumber || null,
        profilePicUrl: parsed.data.profilePicUrl || null,
        currentAddress: parsed.data.currentAddress || null,
        permanentAddress: parsed.data.permanentAddress || null,
        sameAsCurrentAddress: parsed.data.sameAsCurrentAddress,
        personalEmail: parsed.data.personalEmail,
        personalPhone: parsed.data.personalPhone ? parsed.data.personalPhone.replace(/\D/g, "") : null,
        corporateEmail: parsed.data.email || null,
        officialPhone: parsed.data.phone ? parsed.data.phone.replace(/\D/g, "") : null,
        emergencyContactName: parsed.data.emergencyContactName || null,
        emergencyContactPhone: parsed.data.emergencyContactPhone || null,
        emergencyRelationship: parsed.data.emergencyRelationship || null,
        rfidCardNumber: parsed.data.rfidCardNumber || null,
        jobTitle: parsed.data.jobTitle || null,
        reportingManager: parsed.data.reportingManager || null,
        workLocation: parsed.data.workLocation || null,
        basePay: parsed.data.basePay || null,
        allowance: parsed.data.allowance || null,
        bankName: parsed.data.bankName || null,
        bankAccountNumber: parsed.data.bankAccountNumber || null,
        bankIfsc: parsed.data.bankIfsc || null,
        bankAccountHolder: parsed.data.bankAccountHolder || null,
        bankBranch: parsed.data.bankBranch || null,
        educationDegree: parsed.data.educationDegree || null,
        educationInstitution: parsed.data.educationInstitution || null,
        educationYear: parsed.data.educationYear || null,
        educationGrade: parsed.data.educationGrade || null,
        pastCompany: parsed.data.pastCompany || null,
        pastDesignation: parsed.data.pastDesignation || null,
        pastExperienceYears: parsed.data.pastExperienceYears || null,
        docResumeName: parsed.data.docResumeName || null,
        docGovtIdName: parsed.data.docGovtIdName || null,
        docEducationName: parsed.data.docEducationName || null,
        docExperienceName: parsed.data.docExperienceName || null,
      };

      await tx.systemSetting.upsert({
        where: { key: `emp_profile_${newUser.id}` },
        create: {
          key: `emp_profile_${newUser.id}`,
          category: "EMPLOYEE_PROFILE",
          value: JSON.stringify(extendedProfile),
        },
        update: {
          value: JSON.stringify(extendedProfile),
        },
      });
    } catch {
      // Fallback: core user creation proceeds without failure
    }

    return newUser;
  });

  revalidatePath("/admin/employees");
  revalidatePath("/profile");
  revalidatePath("/admin/branches");
  revalidatePath("/admin/masters");

  return {
    success: true,
    data: user,
  }; 
  } catch (err: unknown) {
  const message = err instanceof Error ? err.message : "Failed to create employee";
  return { success: false, error: message };
}
  }

export async function updateEmployeeAction(
  formData: unknown
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canEditEmployees");

    const parsed = updateEmployeeSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((err) => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const {
      id,
      name,
      email,
      phone,
      designationId,
      roleLevel,
      departmentId,
      appRoleId,
      workLocation,
      branchId,
      clusterId,
      productId,
      status,
    } = parsed.data;

    const isHeadOffice = workLocation === "HEAD_OFFICE";
    const isBranchPlacement = workLocation === "BRANCH";
    const effectiveBranchId = isBranchPlacement ? branchId : null;

    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: {
        designation: true,
        managedBranch: true,
        managedCluster: true,
      },
    });

    if (!existingUser) {
      return { success: false, error: "Employee record not found" };
    }

    if (
      existingUser.isPrimarySuperAdmin ||
      existingUser.roleLevel === RoleLevel.SUPER_ADMIN ||
      existingUser.designation.roleLevel === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error:
          "Super Admin accounts cannot be edited or downgraded through employee management. Use the dedicated Super Admin Management workflow.",
      };
    }

    // Check unique email if changed
    const emailConflict = await prisma.user.findFirst({
      where: {
        email: { equals: email, mode: "insensitive" },
        NOT: { id },
      },
    });
    if (emailConflict) {
      return {
        success: false,
        error: `Email "${email}" is already used by another user`,
        fieldErrors: { email: "Email must be unique" },
      };
    }

    // Check designation
    const designation = await prisma.designation.findUnique({
      where: { id: designationId },
    });
    if (!designation) {
      return {
        success: false,
        error: "Designation not found",
        fieldErrors: { designationId: "Invalid designation" },
      };
    }

    if (
      designation.roleLevel === RoleLevel.SUPER_ADMIN ||
      (roleLevel as RoleLevel) === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error:
          "Super Admin authority cannot be granted through employee editing. Use the dedicated Super Admin Management workflow.",
        fieldErrors: {
          designationId: "Super Admin authority is reserved",
        },
      };
    }

    const effectiveRoleLevel = roleLevel as RoleLevel;

    if (appRoleId) {
      const targetRole = await prisma.appRole.findUnique({
        where: { id: appRoleId },
        select: { name: true, isSystem: true },
      });
      if (targetRole?.name.toLowerCase() === "super admin" || targetRole?.isSystem) {
        return {
          success: false,
          error:
            "System Super Admin authority cannot be assigned through employee editing.",
          fieldErrors: { appRoleId: "Super Admin role is reserved" },
        };
      }
    }

    const isBranchRole =
      effectiveRoleLevel === RoleLevel.BRANCH_MANAGER ||
      effectiveRoleLevel === RoleLevel.MANAGER ||
      effectiveRoleLevel === RoleLevel.STAFF ||
      effectiveRoleLevel === RoleLevel.BRANCH_STAFF;

      if (workLocation === "ADMIN_OFFICE") {
        if (!departmentId) {
          return {
            success: false,
            error: "Corporate Department is required for Admin Office",
            fieldErrors: { departmentId: "Corporate Department is required" },
          };
        }
        const deptExists = await prisma.department.findUnique({
          where: { id: departmentId },
          select: { id: true },
        });
        if (!deptExists) {
          return {
            success: false,
            error: "Selected department does not exist",
            fieldErrors: { departmentId: "Invalid department selected" },
          };
        }
      } else if (isBranchPlacement) {
        if (!effectiveBranchId) {
          return {
            success: false,
            error: "Assigned Branch is required for Regional Branch",
            fieldErrors: { branchId: "Assigned Branch is required" },
          };
        }
        const branchExists = await prisma.branch.findUnique({
          where: { id: effectiveBranchId },
          select: { id: true, isHeadOffice: true },
        });
        if (!branchExists || branchExists.isHeadOffice) {
          return {
            success: false, 
            error: "Selected branch is not an active regional branch",
            fieldErrors: { branchId: "Please select an active/deployed branch" },
          };
        }
        if (departmentId) {
          const deptExists = await prisma.department.findUnique({
            where: { id: departmentId },
            select: { id: true },
          });
          if (!deptExists) {
            return {
              success: false,
              error: "Selected department does not exist",
              fieldErrors: { departmentId: "Invalid department selected" },
            };
          }
        }
      } else if (!isHeadOffice && isBranchRole && !effectiveBranchId && !departmentId) {
        return {
          success: false,
          error: "Branch assignment is required",
          fieldErrors: { branchId: "Branch is required" },
        };
      }

      const updatedUser = await prisma.$transaction(async (tx) => {
        // Safe transfer logic:
        // If transferring branch membership, existing attendances & leaves remain intact because they are keyed on userId!
        // If employee was managing an old branch and is transferred to another branch, HQ, or non-BM role:
        if (
          existingUser.managedBranch &&
          (!isBranchPlacement ||
            effectiveRoleLevel !== RoleLevel.BRANCH_MANAGER ||
            (isBranchRole && effectiveBranchId !== existingUser.managedBranch.id))
        ) {
          await tx.branch.update({
            where: { id: existingUser.managedBranch.id },
            data: { branchManagerId: null },
          });
        }

        // If user was managing a cluster and role changed away from CLUSTER_MANAGER:
        if (
          existingUser.managedCluster &&
          effectiveRoleLevel !== RoleLevel.CLUSTER_MANAGER
        ) {
          await tx.cluster.update({
            where: { id: existingUser.managedCluster.id },
            data: { clusterManagerId: null },
          });
        }

        // If user is cluster manager and cluster changed:
        if (
          effectiveRoleLevel === RoleLevel.CLUSTER_MANAGER &&
          clusterId &&
          existingUser.managedCluster &&
          clusterId !== existingUser.managedCluster.id
        ) {
          await tx.cluster.update({
            where: { id: existingUser.managedCluster.id },
            data: { clusterManagerId: null },
          });
          // Check if new cluster has no manager
          const targetCluster = await tx.cluster.findUnique({
            where: { id: clusterId },
          });
          if (targetCluster && !targetCluster.clusterManagerId) {
            await tx.cluster.update({
              where: { id: clusterId },
              data: { clusterManagerId: id },
            });
          }
        }

        const updated = await tx.user.update({
          where: { id },
          data: {
            name,
            email,
            phone,
            designationId,
            roleLevel: effectiveRoleLevel,
            departmentId: departmentId || null,
            appRoleId: appRoleId || null,
            branchId: effectiveBranchId || null,
            productId:
            isBranchPlacement &&
            productId &&
            (effectiveRoleLevel === RoleLevel.STAFF ||
              effectiveRoleLevel === RoleLevel.BRANCH_STAFF ||
              effectiveRoleLevel === RoleLevel.MANAGER)
              ? productId
              : null,
          status,
        },
  });

      try {
        const existingProfileSetting = await tx.systemSetting.findUnique({
          where: { key: `emp_profile_${id}` },
          select: { value: true },
        });
        let profileObj: Record<string, unknown> = {};
        if (existingProfileSetting?.value) {
          try {
            profileObj = JSON.parse(existingProfileSetting.value) as Record<string, unknown>;
          } catch {
            profileObj = {};
          }
        }
        profileObj.workLocation = workLocation;

        await tx.systemSetting.upsert({
          where: { key: `emp_profile_${id}` },
          create: {
            key: `emp_profile_${id}`,
            category: "EMPLOYEE_PROFILE",
            value: JSON.stringify(profileObj),
          },
          update: {
            value: JSON.stringify(profileObj),
          },
        });
      } catch {
        // Non-fatal fallback
      }

      return updated;
    });

    revalidatePath("/admin/employees");
    revalidatePath("/profile");
    revalidatePath("/admin/branches");

    return {
      success: true,
      data: updatedUser,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update employee";
    return { success: false, error: message };
  }
}

export async function toggleEmployeeStatusAction(
  id: string,
  newStatus: UserStatus
): Promise<ActionResponse> {
  try {
    await requireHRManagementSession("canEditEmployees");

    if (!Object.values(UserStatus).includes(newStatus)) {
      return { success: false, error: "Invalid status value provided" };
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: { designation: true },
    });
    if (!user) {
      return { success: false, error: "Employee not found" };
    }

    if (user.isPrimarySuperAdmin) {
      return {
        success: false,
        error: "Security Policy Violation: The Primary Super Admin account cannot be deactivated.",
      };
    }

    if (
      user.roleLevel === RoleLevel.SUPER_ADMIN ||
      user.designation?.roleLevel === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error: "Security Policy Violation: Super Admin accounts must be managed through Settings → Super Admin Management.",
      };
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { status: newStatus },
    });

    revalidatePath("/admin/employees");
    revalidatePath("/profile");
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update employee status";
    return { success: false, error: message };
  }
}

export async function importEmployeesAction(
  rows: ImportEmployeeInput[]
): Promise<ActionResponse<{ imported: number; updated: number; skipped: number; errors: string[] }>> {
  try {
    await requireHRManagementSession("canCreateEmployees");

    if (!Array.isArray(rows) || rows.length === 0) {
      return { success: false, error: "No records found in CSV file" };
    }

    // Preload system lookups
    const [designations, departments, branches, products, clusters] = await Promise.all([
      prisma.designation.findMany(),
      prisma.department.findMany(),
      prisma.branch.findMany(),
      prisma.product.findMany(),
      prisma.cluster.findMany(),
    ]);

    const defaultDesignation =
      designations.find((d) => d.roleLevel === RoleLevel.BRANCH_STAFF) ||
      designations[0];
    if (!defaultDesignation) {
      return { success: false, error: "No designations configured in system" };
    }

    const defaultDepartment = departments[0] || null;
    const defaultPasswordHash = await bcrypt.hash("Password123!", 10);

    let lastGeneratedNumber: number | null = null;
    const allocateEmployeeId = async (preferredId?: string): Promise<string> => {
      if (preferredId && preferredId.trim()) {
        const candidate = preferredId.trim().toUpperCase();
        const exists = await prisma.user.findUnique({ where: { employeeId: candidate } });
        if (!exists) return candidate;
      }
      if (lastGeneratedNumber === null) {
        const nextIdStr = await getNextEmployeeId(prisma);
        const m = /^EMP-(\d+)$/i.exec(nextIdStr);
        lastGeneratedNumber = m ? parseInt(m[1], 10) : 1;
      } else {
        lastGeneratedNumber++;
      }
      return `EMP-${String(lastGeneratedNumber).padStart(3, "0")}`;
    };

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNum = i + 1;

      const name = (row.name || "").trim();
      const rawEmail = ((row.email || row.personalEmail) || "").trim().toLowerCase();

      if (!name) {
        errors.push(`Row ${rowNum}: Employee name is missing`);
        skipped++;
        continue;
      }

      if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        errors.push(`Row ${rowNum}: Valid email address required for "${name}"`);
        skipped++;
        continue;
      }

      // Match designation by title (case-insensitive) or role level
      let matchedDesignation = defaultDesignation;
      if (row.designation && row.designation.trim()) {
        const dTitle = row.designation.trim().toLowerCase();
        const found = designations.find(
          (d) => d.title.toLowerCase() === dTitle || d.id === row.designation
        );
        if (found) matchedDesignation = found;
      } else if (row.roleLevel && row.roleLevel.trim()) {
        const rLevel = row.roleLevel.trim().toUpperCase();
        const found = designations.find((d) => d.roleLevel === rLevel);
        if (found) matchedDesignation = found;
      }

      // Match department by name or code
      let matchedDepartmentId = matchedDesignation.departmentId || defaultDepartment?.id || null;
      if (row.department && row.department.trim()) {
        const dSearch = row.department.trim().toLowerCase();
        const found = departments.find(
          (d) =>
            d.name.toLowerCase() === dSearch ||
            d.code.toLowerCase() === dSearch ||
            d.id === row.department
        );
        if (found) matchedDepartmentId = found.id;
      }

      // Match branch by code or name
      let matchedBranchId: string | null = null;
      if (row.branchCode && row.branchCode.trim()) {
        const bCode = row.branchCode.trim().toLowerCase();
        const found = branches.find((b) => b.code.toLowerCase() === bCode);
        if (found) matchedBranchId = found.id;
      } else if (row.branchName && row.branchName.trim()) {
        const bName = row.branchName.trim().toLowerCase();
        const found = branches.find((b) => b.name.toLowerCase() === bName);
        if (found) matchedBranchId = found.id;
      }

      // Match product by name
      let matchedProductId: string | null = null;
      if (row.productLine && row.productLine.trim() && row.productLine.trim().toUpperCase() !== "N/A") {
        const pSearch = row.productLine.trim().toLowerCase();
        const found = products.find((p) => p.name.toLowerCase() === pSearch);
        if (found) matchedProductId = found.id;
      }

      // Phone formatting
      const cleanPhone = row.phone ? row.phone.replace(/\D/g, "") : null;

      // Status
      const normalizedStatus = row.status?.trim().toUpperCase();
      const status: UserStatus =
        normalizedStatus === "INACTIVE"
          ? UserStatus.INACTIVE
          : normalizedStatus === "ON_LEAVE"
            ? UserStatus.ON_LEAVE
            : UserStatus.ACTIVE;

      const normalizedWorkLocation =
        row.workLocation?.trim().toUpperCase() || (matchedBranchId ? "BRANCH" : "HEAD_OFFICE");
      const effectiveBranchId =
        normalizedWorkLocation === "BRANCH" ? matchedBranchId : null;

      let matchedClusterId: string | null = null;
      if (row.cluster?.trim()) {
        const clusterSearch = row.cluster.trim().toLowerCase();
        const found = clusters.find(
          (cluster) =>
            cluster.name.toLowerCase() === clusterSearch ||
            cluster.id === row.cluster
        );
        if (found) matchedClusterId = found.id;
      }

      // Check existing user by email or employeeId
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: rawEmail },
            ...(row.employeeId && row.employeeId.trim() ? [{ employeeId: row.employeeId.trim().toUpperCase() }] : []),
          ],
        },
        include: {
          designation: { select: { roleLevel: true } },
          managedCluster: { select: { id: true } },
        },
      });

      const parsedImportRole = parseAssignableRoleLevelInput(row.roleLevel);
      const resolvedImportRoleLevel = parsedImportRole || getEffectiveRoleLevel({ designation: matchedDesignation });

      let targetUserId: string;
      const customPasswordHash =
        row.password && row.password.trim()
          ? await bcrypt.hash(row.password.trim(), 10)
          : null;

      if (existingUser) {
        if (
          existingUser.isPrimarySuperAdmin ||
          existingUser.roleLevel === RoleLevel.SUPER_ADMIN ||
          existingUser.designation.roleLevel === RoleLevel.SUPER_ADMIN
        ) {
          errors.push(`Row ${rowNum}: Protected Super Admin account "${existingUser.employeeId}" was skipped.`);
          skipped++;
          continue;
        }
        // Update basic record
        const updatedUser = await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            name,
            email: rawEmail,
            phone: cleanPhone || existingUser.phone,
            ...(customPasswordHash ? { passwordHash: customPasswordHash } : {}),
            designationId: matchedDesignation.id,
            roleLevel: parsedImportRole || existingUser.roleLevel || resolvedImportRoleLevel,
            departmentId: matchedDepartmentId,
            branchId: effectiveBranchId || existingUser.branchId,
            productId: matchedProductId || existingUser.productId,
            status,
          },
        });
        targetUserId = updatedUser.id;
        updated++;
      } else {
        const empId = await allocateEmployeeId(row.employeeId);
        const newUser = await prisma.user.create({
          data: {
            employeeId: empId,
            name,
            email: rawEmail,
            phone: cleanPhone,
            passwordHash: customPasswordHash || defaultPasswordHash,
            designationId: matchedDesignation.id,
            roleLevel: resolvedImportRoleLevel,
            departmentId: matchedDepartmentId,
            branchId: effectiveBranchId,
            productId: matchedProductId,
            status,
          },
        });
        targetUserId = newUser.id;
        imported++;
      }

      if (
        resolvedImportRoleLevel === RoleLevel.CLUSTER_MANAGER &&
        matchedClusterId
      ) {
        const cluster = await prisma.cluster.findUnique({
          where: { id: matchedClusterId },
          select: { clusterManagerId: true },
        });
        if (
          cluster &&
          (!cluster.clusterManagerId ||
            cluster.clusterManagerId === targetUserId)
        ) {
          await prisma.cluster.update({
            where: { id: matchedClusterId },
            data: { clusterManagerId: targetUserId },
          });
        }
      }

      // Persist full extended onboarding profile details in systemSetting (matching all 5 steps of the onboard form)
      try {
        const extendedProfile = {
          dob: row.dob || null,
          pob: row.pob || null,
          gender: row.gender || "Male",
          nationality: row.nationality || "Indian",
          governmentIdType: row.governmentIdType || "Aadhaar Card",
          governmentIdNumber: row.governmentIdNumber ? row.governmentIdNumber.replace(/\D/g, "") : null,
          profilePicUrl: null,
          currentAddress: row.currentAddress || null,
          permanentAddress: row.permanentAddress || row.currentAddress || null,
          personalEmail: row.personalEmail || rawEmail,
          personalPhone: row.personalPhone ? row.personalPhone.replace(/\D/g, "") : cleanPhone,
          corporateEmail: rawEmail || row.personalEmail || null,
          officialPhone: cleanPhone || (row.personalPhone ? row.personalPhone.replace(/\D/g, "") : null),
          emergencyContactName: row.emergencyContactName || null,
          emergencyContactPhone: row.emergencyContactPhone ? row.emergencyContactPhone.replace(/\D/g, "") : null,
          emergencyRelationship: row.emergencyRelationship || null,
          rfidCardNumber: row.rfidCardNumber || null,
          jobTitle: row.jobTitle || matchedDesignation.title,
          reportingManager: row.reportingManager || null,
          workLocation: normalizedWorkLocation,
          basePay: row.basePay || null,
          allowance: row.allowance || null,
          bankName: row.bankName || null,
          bankAccountNumber: row.bankAccountNumber || null,
          bankIfsc: row.bankIfsc || null,
          bankAccountHolder: row.bankAccountHolder || name,
          bankBranch: row.bankBranch || null,
          educationDegree: row.educationDegree || null,
          educationInstitution: row.educationInstitution || null,
          educationYear: row.educationYear || null,
          educationGrade: row.educationGrade || null,
          pastCompany: row.pastCompany || null,
          pastDesignation: row.pastDesignation || null,
          pastExperienceYears: row.pastExperienceYears || null,
          docResumeName: null,
          docGovtIdName: null,
          docEducationName: null,
          docExperienceName: null,
        };

        await prisma.systemSetting.upsert({
          where: { key: `emp_profile_${targetUserId}` },
          create: {
            key: `emp_profile_${targetUserId}`,
            category: "EMPLOYEE_PROFILE",
            value: JSON.stringify(extendedProfile),
          },
          update: {
            value: JSON.stringify(extendedProfile),
          },
        });
      } catch {
        // Fallback: core user creation proceeds without failure
      }
    }

    revalidatePath("/admin/employees");
    revalidatePath("/profile");
    return {
      success: true,
      data: { imported, updated, skipped, errors },
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to import employees from CSV";
    return { success: false, error: message };
  }
}
