"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Prisma, RoleLevel, UserStatus } from "@prisma/client";
import {
  ActionResponse,
  requirePrimarySuperAdminSession,
} from "@/lib/action-utils";
import {
  acquireSuperAdminProvisioningLock,
  ensureSuperAdminAuthority,
  getNextEmployeeId,
} from "@/lib/super-admin-provisioning";

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

const createSecondarySchema = z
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

async function assertPrimaryStillAuthorized(
  tx: Prisma.TransactionClient,
  userId: string
) {
  const [user, company] = await Promise.all([
    tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        isPrimarySuperAdmin: true,
        designation: { select: { roleLevel: true } },
      },
    }),
    tx.company.findUnique({
      where: { code: "RUPEEAPEX" },
      select: { isInitialized: true, primarySuperAdminId: true },
    }),
  ]);

  if (
    !user ||
    user.status === UserStatus.INACTIVE ||
    !user.isPrimarySuperAdmin ||
    user.designation.roleLevel !== RoleLevel.SUPER_ADMIN ||
    !company?.isInitialized ||
    company.primarySuperAdminId !== user.id
  ) {
    throw new Error(
      "Unauthorized: only the active Primary Super Admin recorded for RupeeApex can perform this operation."
    );
  }

  return user;
}

export async function createSecondarySuperAdminAction(
  formData: unknown
): Promise<ActionResponse<{ email: string; employeeId: string }>> {
  try {
    const primarySession = await requirePrimarySuperAdminSession();
    const parsed = createSecondarySchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0]) fieldErrors[String(issue.path[0])] = issue.message;
      }
      return { success: false, error: "Validation failed", fieldErrors };
    }

    const { name, email, phone, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 12);

    const created = await prisma.$transaction(
      async (tx) => {
        await acquireSuperAdminProvisioningLock(tx);
        const primary = await assertPrimaryStillAuthorized(tx, primarySession.id);

        const activeCount = await tx.user.count({
          where: {
            status: { not: UserStatus.INACTIVE },
            designation: { roleLevel: RoleLevel.SUPER_ADMIN },
          },
        });
        if (activeCount >= 2) {
          throw new Error(
            "The maximum of two active Super Admin accounts has been reached."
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
        const secondary = await tx.user.create({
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
            isPrimarySuperAdmin: false,
          },
        });

        await tx.securityAuditLog.create({
          data: {
            action: "SECONDARY_SUPER_ADMIN_CREATED",
            performedById: primary.id,
            performedByEmail: primary.email,
            targetEmail: secondary.email,
            status: "SUCCESS",
            details: JSON.stringify({
              userId: secondary.id,
              employeeId: secondary.employeeId,
              name: secondary.name,
            }),
          },
        });

        return { email: secondary.email, employeeId: secondary.employeeId };
      },
      { isolationLevel: "ReadCommitted", timeout: 15000 }
    );

    revalidatePath("/admin/settings");
    revalidatePath("/admin/employees");
    revalidatePath("/dashboard");
    return { success: true, data: created };
  } catch (error) {
    console.error("[createSecondarySuperAdminAction Error]", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create Secondary Super Admin.",
    };
  }
}

export async function toggleSecondarySuperAdminStatusAction(
  userId: string,
  newStatus: UserStatus
): Promise<ActionResponse> {
  try {
    const primarySession = await requirePrimarySuperAdminSession();
    if (!Object.values(UserStatus).includes(newStatus)) {
      return { success: false, error: "Invalid account status." };
    }
    if (newStatus === UserStatus.ON_LEAVE) {
      return {
        success: false,
        error: "Secondary account status must be Active or Inactive.",
      };
    }

    await prisma.$transaction(
      async (tx) => {
        await acquireSuperAdminProvisioningLock(tx);
        const primary = await assertPrimaryStillAuthorized(
          tx,
          primarySession.id
        );
        const target = await tx.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            status: true,
            isPrimarySuperAdmin: true,
            designation: { select: { roleLevel: true } },
          },
        });

        if (
          !target ||
          target.isPrimarySuperAdmin ||
          target.designation.roleLevel !== RoleLevel.SUPER_ADMIN
        ) {
          throw new Error("Only a Secondary Super Admin account can be managed here.");
        }

        if (
          target.status === UserStatus.INACTIVE &&
          newStatus !== UserStatus.INACTIVE
        ) {
          const activeCount = await tx.user.count({
            where: {
              status: { not: UserStatus.INACTIVE },
              designation: { roleLevel: RoleLevel.SUPER_ADMIN },
            },
          });
          if (activeCount >= 2) {
            throw new Error(
              "The maximum of two active Super Admin accounts has been reached."
            );
          }
        }

        await tx.user.update({
          where: { id: target.id },
          data: { status: newStatus },
        });
        await tx.securityAuditLog.create({
          data: {
            action: `SECONDARY_SUPER_ADMIN_STATUS_${newStatus}`,
            performedById: primary.id,
            performedByEmail: primary.email,
            targetEmail: target.email,
            status: "SUCCESS",
            details: JSON.stringify({ userId: target.id, newStatus }),
          },
        });
      },
      { isolationLevel: "ReadCommitted", timeout: 15000 }
    );

    revalidatePath("/admin/settings");
    revalidatePath("/admin/employees");
    return { success: true };
  } catch (error) {
    console.error("[toggleSecondarySuperAdminStatusAction Error]", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update Secondary Super Admin status.",
    };
  }
}
