import bcrypt from "bcryptjs";
import { RoleLevel, UserStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { acquireSuperAdminProvisioningLock } from "../src/lib/super-admin-provisioning";

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

async function recoverPrimarySuperAdmin() {
  const password = process.env.PRIMARY_SUPER_ADMIN_RECOVERY_PASSWORD;
  const operator = process.env.PRIMARY_SUPER_ADMIN_RECOVERY_ACTOR?.trim();
  if (!password || !operator) {
    throw new Error(
      "Set PRIMARY_SUPER_ADMIN_RECOVERY_PASSWORD and PRIMARY_SUPER_ADMIN_RECOVERY_ACTOR in the trusted operator environment."
    );
  }
  if (!passwordRegex.test(password)) {
    throw new Error(
      "Recovery password must contain at least 8 characters, uppercase, lowercase, a number, and a special character."
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await prisma.$transaction(
    async (tx) => {
      await acquireSuperAdminProvisioningLock(tx);
      const company = await tx.company.findUnique({
        where: { code: "RUPEEAPEX" },
      });
      if (!company?.isInitialized || !company.primarySuperAdminId) {
        throw new Error(
          "Recovery refused: the initialized company does not identify a Primary Super Admin."
        );
      }

      const primary = await tx.user.findUnique({
        where: { id: company.primarySuperAdminId },
        include: { designation: true },
      });
      if (
        !primary ||
        !primary.isPrimarySuperAdmin ||
        primary.designation.roleLevel !== RoleLevel.SUPER_ADMIN
      ) {
        throw new Error(
          "Recovery refused: the designated Primary Super Admin record is missing or inconsistent. No account was created or transferred."
        );
      }

      if (primary.status === UserStatus.INACTIVE) {
        const activeCount = await tx.user.count({
          where: {
            status: { not: UserStatus.INACTIVE },
            designation: { roleLevel: RoleLevel.SUPER_ADMIN },
          },
        });
        if (activeCount >= 2) {
          throw new Error(
            "Recovery refused: activating the Primary Super Admin would exceed the two-active-account limit."
          );
        }
      }

      await tx.user.update({
        where: { id: primary.id },
        data: { passwordHash, status: UserStatus.ACTIVE },
      });
      await tx.securityAuditLog.create({
        data: {
          action: "PRIMARY_SUPER_ADMIN_ACCESS_RECOVERED",
          performedByEmail: operator,
          targetEmail: primary.email,
          status: "SUCCESS",
          details: JSON.stringify({
            userId: primary.id,
            employeeId: primary.employeeId,
            recoveryMethod: "trusted database operator CLI",
          }),
        },
      });

      return { email: primary.email, employeeId: primary.employeeId };
    },
    { isolationLevel: "ReadCommitted", timeout: 15000 }
  );

  console.log(
    `Primary Super Admin access restored for ${result.email} (${result.employeeId}).`
  );
}

recoverPrimarySuperAdmin()
  .catch((error: unknown) => {
    console.error(
      "Primary Super Admin recovery failed:",
      error instanceof Error ? error.message : error
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
