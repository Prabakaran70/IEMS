"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { RoleLevel, UserStatus } from "@prisma/client";
import { requireHRManagementSession, ActionResponse } from "@/lib/action-utils";

const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

function validateProfilePhotoSize(val?: string | null): boolean {
  if (!val || typeof val !== "string") return true;
  if (!val.startsWith("data:")) return true;
  const commaIdx = val.indexOf(",");
  const base64Data = commaIdx >= 0 ? val.substring(commaIdx + 1) : val;
  let padding = 0;
  if (base64Data.endsWith("==")) padding = 2;
  else if (base64Data.endsWith("=")) padding = 1;
  const byteLength = (base64Data.length * 3) / 4 - padding;
  return byteLength <= MAX_PROFILE_PHOTO_BYTES;
}

export const createEmployeeSchema = z.object({
  name: z
    .string()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters")
    .transform((val) => val.trim()),
  employeeId: z
    .string()
    .min(2, "Employee ID must be at least 2 characters")
    .max(30, "Employee ID cannot exceed 30 characters")
    .transform((val) => val.trim().toUpperCase()),
  email: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim().toLowerCase() : null)),
  phone: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  password: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : "Password123!")),
  designationId: z.string().min(1, "Designation is required"),
  workLocation: z.enum(["HEAD_OFFICE", "BRANCH"]).optional().default("HEAD_OFFICE"),
  departmentId: z
    .string({ required_error: "Corporate Department is required" })
    .min(1, "Corporate Department is required")
    .transform((val) => val.trim()),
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

  // Extended Onboarding Profile Fields (Optional & Safe)
  dob: z.string().optional().nullable(),
  pob: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  governmentIdType: z.string().optional().nullable(),
  governmentIdNumber: z.string().optional().nullable(),
  profilePicUrl: z
    .string()
    .optional()
    .nullable()
    .refine(
      (val) => validateProfilePhotoSize(val),
      "Profile photo size must not exceed 5 MB. Please select an image smaller than 5 MB."
    ),
  currentAddress: z.string().optional().nullable(),
  permanentAddress: z.string().optional().nullable(),
  personalEmail: z
    .string({ required_error: "Personal email address is required" })
    .min(1, "Personal email address is required")
    .transform((val) => val.trim().toLowerCase()),
  personalPhone: z
    .string({ required_error: "Personal mobile phone is required" })
    .min(1, "Personal mobile phone is required")
    .transform((val) => val.trim()),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  emergencyRelationship: z.string().optional().nullable(),
  rfidCardNumber: z.string().optional().nullable(),
  jobTitle: z.string().optional().nullable(),
  reportingManager: z.string().optional().nullable(),
  basePay: z.string().optional().nullable(),
  allowance: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  bankAccountNumber: z.string().optional().nullable(),
  bankIfsc: z.string().optional().nullable(),
  bankAccountHolder: z.string().optional().nullable(),
  bankBranch: z.string().optional().nullable(),
  educationDegree: z.string().optional().nullable(),
  educationInstitution: z.string().optional().nullable(),
  educationYear: z.string().optional().nullable(),
  educationGrade: z.string().optional().nullable(),
  pastCompany: z.string().optional().nullable(),
  pastDesignation: z.string().optional().nullable(),
  pastExperienceYears: z.string().optional().nullable(),
  docResumeName: z.string().optional().nullable(),
  docGovtIdName: z.string().optional().nullable(),
  docEducationName: z.string().optional().nullable(),
  docExperienceName: z.string().optional().nullable(),
}).superRefine((data, ctx) => {
  // Validate Aadhaar when type is Aadhaar Card (or when Aadhaar number is provided)
  const isAadhaar = !data.governmentIdType || data.governmentIdType === "Aadhaar Card";
  if (isAadhaar) {
    const aadhaar = (data.governmentIdNumber || "").trim();
    if (!aadhaar || !/^\d{12}$/.test(aadhaar)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Aadhaar number must contain exactly 12 digits.",
        path: ["governmentIdNumber"],
      });
    }
  }

  // Personal Email Address validation (Mandatory)
  if (!data.personalEmail || data.personalEmail.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Personal email address is required",
      path: ["personalEmail"],
    });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.personalEmail.trim())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Please enter a valid personal email address",
      path: ["personalEmail"],
    });
  }

  // Corporate / Portal Email validation (Optional, validate format if provided)
  if (data.email && data.email.trim().length > 0) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please enter a valid corporate email address",
        path: ["email"],
      });
    }
  }

  // Personal Mobile Phone validation (Mandatory, 10-digit Indian mobile starting with 6,7,8,9)
  if (!data.personalPhone || data.personalPhone.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Personal mobile phone is required",
      path: ["personalPhone"],
    });
  } else {
    const cleanedPersonal = data.personalPhone.replace(/\D/g, "");
    if (!/^[6-9]/.test(cleanedPersonal)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mobile number must begin with 6, 7, 8, or 9",
        path: ["personalPhone"],
      });
    } else if (cleanedPersonal.length !== 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mobile number must be exactly 10 digits",
        path: ["personalPhone"],
      });
    }
  }

  // Official Phone Number validation (Optional, but if entered must follow Indian 10-digit rules)
  if (data.phone && data.phone.trim().length > 0) {
    const cleanedPhone = data.phone.replace(/\D/g, "");
    if (!/^[6-9]/.test(cleanedPhone)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Official phone number must begin with 6, 7, 8, or 9",
        path: ["phone"],
      });
    } else if (cleanedPhone.length !== 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Official phone number must be exactly 10 digits",
        path: ["phone"],
      });
    }
  }

  // Relationship dropdown validation (Remove Child and Others)
  if (data.emergencyRelationship && ["Child", "Other", "Others"].includes(data.emergencyRelationship)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Selected relationship option is no longer valid",
      path: ["emergencyRelationship"],
    });
  }

  // Corporate Department validation (Mandatory)
  if (!data.departmentId || data.departmentId.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Corporate Department is required",
      path: ["departmentId"],
    });
  }

  // Official Designation validation (Mandatory)
  if (!data.designationId || data.designationId.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Official Designation is required",
      path: ["designationId"],
    });
  }

  // Branch validation if Regional Branch
  if (data.workLocation === "BRANCH" && (!data.branchId || data.branchId.trim().length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Branch assignment is required for branch personnel",
      path: ["branchId"],
    });
  }

  // All 5 stages completion checks
  if (!data.basePay || data.basePay.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Base pay is required",
      path: ["basePay"],
    });
  }
  if (!data.bankAccountNumber || data.bankAccountNumber.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Bank account number is required",
      path: ["bankAccountNumber"],
    });
  }
  if (!data.bankIfsc || data.bankIfsc.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Bank IFSC code is required",
      path: ["bankIfsc"],
    });
  }
  if (!data.educationDegree || data.educationDegree.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Highest qualification / degree is required",
      path: ["educationDegree"],
    });
  }
  if (!data.educationInstitution || data.educationInstitution.trim().length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Institution / University is required",
      path: ["educationInstitution"],
    });
  }
});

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
  workLocation: z.enum(["HEAD_OFFICE", "BRANCH"]).optional().default("BRANCH"),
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
    if (designation.roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error: "Security Policy: Super Admin accounts cannot be created through employee onboarding. Use initial setup or Super Admin Management.",
        fieldErrors: {
          designationId: "Super Admin authority cannot be assigned via standard onboarding",
        },
      };
    }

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

    // Validate Branch or Cluster requirement based on roleLevel
    // If assigned to Head Office or Corporate Department, branch assignment is optional
    if (
      !isHeadOffice &&
      (designation.roleLevel === RoleLevel.BRANCH_MANAGER ||
        designation.roleLevel === RoleLevel.BRANCH_STAFF) &&
      !departmentId
    ) {
      if (!effectiveBranchId) {
        return {
          success: false,
          error: "Branch assignment is mandatory for branch personnel",
          fieldErrors: {
            branchId: "Branch is required for branch managers and staff",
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
    } else if (designation.roleLevel === RoleLevel.CLUSTER_MANAGER) {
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
          departmentId: departmentId || null,
          appRoleId: appRoleId || null,
          branchId: effectiveBranchId || null,
          productId:
            !isHeadOffice && designation.roleLevel === RoleLevel.BRANCH_STAFF ? productId : null,
          status,
        },
      });

      // If Cluster Manager and cluster currently has no manager, assign them
      if (designation.roleLevel === RoleLevel.CLUSTER_MANAGER && clusterId) {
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
      if (!isHeadOffice && designation.roleLevel === RoleLevel.BRANCH_MANAGER && effectiveBranchId) {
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
          personalEmail: parsed.data.personalEmail,
          personalPhone: parsed.data.personalPhone ? parsed.data.personalPhone.replace(/\D/g, "") : null,
          corporateEmail: parsed.data.email || null,
          officialPhone: parsed.data.phone ? parsed.data.phone.replace(/\D/g, "") : null,
          emergencyContactName: parsed.data.emergencyContactName || null,
          emergencyContactPhone: parsed.data.emergencyContactPhone || null,
          emergencyRelationship: parsed.data.emergencyRelationship || null,
          rfidCardNumber: null,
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
      existingUser.designation.roleLevel === RoleLevel.SUPER_ADMIN
    ) {
      return {
        success: false,
        error:
          "Super Admin accounts cannot be edited through employee management. Use the dedicated Super Admin Management workflow.",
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

    if (designation.roleLevel === RoleLevel.SUPER_ADMIN) {
      return {
        success: false,
        error:
          "Super Admin authority cannot be granted through employee editing. Use the dedicated Super Admin Management workflow.",
        fieldErrors: {
          designationId: "Super Admin authority is reserved",
        },
      };
    }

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
      designation.roleLevel === RoleLevel.BRANCH_MANAGER ||
      designation.roleLevel === RoleLevel.BRANCH_STAFF;

    if (!isHeadOffice && isBranchRole && !effectiveBranchId && !departmentId) {
      return {
        success: false,
        error: "Branch assignment is required",
        fieldErrors: { branchId: "Branch is required" },
      };
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      // Safe transfer logic:
      // If transferring branch membership, existing attendances & leaves remain intact because they are keyed on userId!
      // If employee was managing an old branch and is transferred to another branch or HQ:
      if (
        existingUser.managedBranch &&
        (isHeadOffice || (isBranchRole && effectiveBranchId !== existingUser.managedBranch.id))
      ) {
        await tx.branch.update({
          where: { id: existingUser.managedBranch.id },
          data: { branchManagerId: null },
        });
      }

      // If user was managing a cluster and role changed away from CLUSTER_MANAGER:
      if (
        existingUser.managedCluster &&
        designation.roleLevel !== RoleLevel.CLUSTER_MANAGER
      ) {
        await tx.cluster.update({
          where: { id: existingUser.managedCluster.id },
          data: { clusterManagerId: null },
        });
      }

      // If user is cluster manager and cluster changed:
      if (
        designation.roleLevel === RoleLevel.CLUSTER_MANAGER &&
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
          departmentId: departmentId || null,
          appRoleId: appRoleId || null,
          branchId: effectiveBranchId || null,
          productId:
            !isHeadOffice && designation.roleLevel === RoleLevel.BRANCH_STAFF ? productId : null,
          status,
        },
      });

      return updated;
    });

    revalidatePath("/admin/employees");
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

    if (user.designation?.roleLevel === RoleLevel.SUPER_ADMIN) {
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
    return { success: true, data: updated };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update employee status";
    return { success: false, error: message };
  }
}
