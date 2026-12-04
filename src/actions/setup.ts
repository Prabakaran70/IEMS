"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { RoleLevel, UserStatus } from "@prisma/client";
import { ActionResponse } from "@/lib/action-utils";
import {
  acquireSuperAdminProvisioningLock,
  ensureSuperAdminAuthority,
  getNextEmployeeId,
} from "@/lib/super-admin-provisioning";

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

const initialSetupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name cannot exceed 100 characters"),
    email: z
      .string()
      .trim()
      .email("A valid official email address is required")
      .transform((value) => value.toLowerCase()),
    phone: z
      .string()
      .trim()
      .min(10, "Mobile number must be at least 10 digits")
      .max(15, "Mobile number cannot exceed 15 digits")
      .regex(/^[0-9+\s\-()]+$/, "Please enter a valid mobile number"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long")
      .regex(
        passwordRegex,
        "Password must contain uppercase, lowercase, number, and a special character"
      ),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export async function submitInitialSetupFormAction(
  formData: unknown
): Promise<ActionResponse<{ email: string; employeeId: string }>> {
  const parsed = initialSetupSchema.safeParse(formData);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0]) fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { success: false, error: "Validation failed", fieldErrors };
  }

  const { name, email, phone, password } = parsed.data;

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const created = await prisma.$transaction(
      async (tx) => {
        await acquireSuperAdminProvisioningLock(tx);

        const company = await tx.company.findUnique({
          where: { code: "RUPEEAPEX" },
        });
        const existingSuperAdmin = await tx.user.findFirst({
          where: { designation: { roleLevel: RoleLevel.SUPER_ADMIN } },
          select: { id: true },
        });

        if (company?.isInitialized || existingSuperAdmin) {
          throw new Error(
            "Application setup is already complete. Please sign in."
          );
        }

        const emailConflict = await tx.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: { id: true },
        });
        if (emailConflict) {
          throw new Error("This email address is already registered.");
        }

        const { designation, appRole } = await ensureSuperAdminAuthority(tx);
        const headOffice = await tx.branch.findFirst({
          where: { isHeadOffice: true },
          select: { id: true },
        });
        const employeeId = await getNextEmployeeId(tx);

        const primary = await tx.user.create({
          data: {
            employeeId,
            name,
            email,
            phone,
            passwordHash,
            designationId: designation.id,
            roleLevel: RoleLevel.SUPER_ADMIN,
            appRoleId: appRole.id,
            branchId: headOffice?.id ?? null,
            status: UserStatus.ACTIVE,
            isPrimarySuperAdmin: true,
          },
        });

        await tx.company.upsert({
          where: { code: "RUPEEAPEX" },
          create: {
            name: "RupeeApex",
            code: "RUPEEAPEX",
            isInitialized: true,
            initializedAt: new Date(),
            primarySuperAdminId: primary.id,
          },
          update: {
            isInitialized: true,
            initializedAt: new Date(),
            primarySuperAdminId: primary.id,
          },
        });

        await tx.securityAuditLog.create({
          data: {
            action: "PRIMARY_SUPER_ADMIN_CREATED",
            performedById: primary.id,
            performedByEmail: primary.email,
            targetEmail: primary.email,
            status: "SUCCESS",
            details: JSON.stringify({
              employeeId: primary.employeeId,
              name: primary.name,
              organization: "RupeeApex",
            }),
          },
        });

        return { email: primary.email, employeeId: primary.employeeId };
      },
      { isolationLevel: "ReadCommitted", timeout: 15000 }
    );

    return { success: true, data: created };
  } catch (error) {
    console.error("[submitInitialSetupFormAction Error]", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to complete setup.",
    };
  }
}
