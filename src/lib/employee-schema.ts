import { z } from "zod";
import { RoleLevel, UserStatus } from "@prisma/client";

export interface ImportEmployeeInput {
  // Identity & Core
  employeeId?: string;
  name: string;
  email?: string;
  phone?: string;
  password?: string;
  designation?: string;
  roleLevel?: string;
  department?: string;
  workLocation?: "HEAD_OFFICE" | "BRANCH" | string;
  branchCode?: string;
  branchName?: string;
  cluster?: string;
  productLine?: string;
  status?: string;

  // Step 1: Personal Details
  dob?: string;
  pob?: string;
  gender?: string;
  nationality?: string;
  governmentIdType?: string;
  governmentIdNumber?: string;

  // Step 2: Contact & Emergency Details
  personalEmail?: string;
  personalPhone?: string;
  currentAddress?: string;
  permanentAddress?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyRelationship?: string;

  // Step 3: Employment & Hierarchy
  jobTitle?: string;
  reportingManager?: string;
  rfidCardNumber?: string;

  // Step 4: Compensation & Banking
  basePay?: string;
  allowance?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankAccountHolder?: string;
  bankBranch?: string;

  // Step 5: Qualification & Experience
  educationDegree?: string;
  educationInstitution?: string;
  educationYear?: string;
  educationGrade?: string;
  pastCompany?: string;
  pastDesignation?: string;
  pastExperienceYears?: string;
}

export const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateProfilePhotoSize(val?: string | null): boolean {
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
  roleLevel: z.enum([RoleLevel.STAFF, RoleLevel.MANAGER, RoleLevel.BRANCH_MANAGER], {
    required_error: "Role is required",
    invalid_type_error: "Please select a valid Role (Staff, Manager, or Branch Manager)",
  }),
  workLocation: z.enum(["HEAD_OFFICE", "ADMIN_OFFICE", "BRANCH"]).optional().default("HEAD_OFFICE"),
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
  sameAsCurrentAddress: z.boolean().optional().default(false),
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

    // Branch validation if Regional Branch or Admin Office
    if (
      (data.workLocation === "BRANCH" || data.workLocation === "ADMIN_OFFICE") &&
      (!data.branchId || data.branchId.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          data.workLocation === "ADMIN_OFFICE"
            ? "Assigned Branch is required for Admin Office"
            : "Branch assignment is required for branch personnel",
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
