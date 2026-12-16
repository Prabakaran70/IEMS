"use server";

import { z } from "zod";
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateProfilePhotoSize } from "@/lib/employee-schema";
import type { ActionResponse } from "@/lib/action-utils";

const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) => value || null);

const optionalEmail = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .or(z.literal(""))
  .transform((value) => value || null);

const optionalPhone = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true;
    const digits = value.replace(/\D/g, "");
    return (
      /^\+?[\d\s().-]+$/.test(value) &&
      digits.length >= 7 &&
      digits.length <= 15
    );
  }, "Enter a valid phone number.")
  .transform((value) => value || null);

const profileDetailsSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required.").max(60),
    lastName: z.string().trim().max(60),
    dob: z
      .string()
      .refine(
        (value) =>
          !value ||
          (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
            !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()) &&
            new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) ===
              value),
        "Enter a valid date of birth."
      )
      .transform((value) => value || null),
    gender: optionalText(80),
    maritalStatus: optionalText(80),
    bloodGroup: optionalText(20),
    personalEmail: optionalEmail,
    personalPhone: optionalPhone,
    alternatePhone: optionalPhone,
    currentAddress: optionalText(1000),
    permanentAddress: optionalText(1000),
    emergencyContactName: optionalText(120),
    emergencyRelationship: optionalText(80),
    emergencyContactPhone: optionalPhone,
    alternateEmergencyContactPhone: optionalPhone,
    emergencyContactAddress: optionalText(1000),
    profilePicUrl: z
      .string()
      .nullable()
      .optional()
      .refine(
        (value) =>
          value === undefined ||
          value === null ||
          (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value) &&
            validateProfilePhotoSize(value)),
        "Select a JPG, JPEG, PNG, or WEBP image smaller than 5 MB."
      ),
  })
  .strict()
  .superRefine((data, context) => {
    if (`${data.firstName} ${data.lastName}`.trim().length > 100) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lastName"],
        message: "Full name cannot exceed 100 characters.",
      });
    }
  });

const profilePhotoSchema = z
  .string()
  .nullable()
  .refine(
    (value) =>
      value === null ||
      (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value) &&
        validateProfilePhotoSize(value)),
    "Select a JPG, JPEG, PNG, or WEBP image smaller than 5 MB."
  );

export async function updateOwnProfilePhotoAction(
  profilePicUrl: unknown
): Promise<ActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Authentication required." };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { status: true },
    });
    if (!user || user.status === "INACTIVE") {
      return {
        success: false,
        error: "An active employee account is required to update the profile photo.",
      };
    }

    const parsedPhoto = profilePhotoSchema.safeParse(profilePicUrl);
    if (!parsedPhoto.success) {
      return {
        success: false,
        error: parsedPhoto.error.issues[0]?.message || "Invalid profile photo.",
      };
    }

    const settingKey = `emp_profile_${session.user.id}`;
    const existingSetting = await prisma.systemSetting.findUnique({
      where: { key: settingKey },
      select: { value: true },
    });
    let profile: Record<string, unknown> = {};

    if (existingSetting?.value) {
      const parsedProfile: unknown = JSON.parse(existingSetting.value);
      if (
        parsedProfile &&
        typeof parsedProfile === "object" &&
        !Array.isArray(parsedProfile)
      ) {
        profile = parsedProfile as Record<string, unknown>;
      }
    }

    profile.profilePicUrl = parsedPhoto.data;
    await prisma.systemSetting.upsert({
      where: { key: settingKey },
      create: {
        key: settingKey,
        category: "EMPLOYEE_PROFILE",
        value: JSON.stringify(profile),
      },
      update: { value: JSON.stringify(profile) },
    });

    revalidatePath("/profile");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update profile photo.",
    };
  }
}

export async function updateOwnProfileDetailsAction(
  input: unknown
): Promise<ActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Authentication required." };
    }

    const parsed = profileDetailsSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      }
      return {
        success: false,
        error: "Please correct the highlighted fields.",
        fieldErrors,
      };
    }

    const data = parsed.data;
    const name = `${data.firstName} ${data.lastName}`.trim();

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: session.user.id },
        select: { status: true },
      });
      if (!user || user.status === "INACTIVE") {
        throw new Error(
          "An active employee account is required to update this profile."
        );
      }

      const settingKey = `emp_profile_${session.user.id}`;
      const existingSetting = await tx.systemSetting.findUnique({
        where: { key: settingKey },
        select: { value: true },
      });
      let profile: Record<string, unknown> = {};

      if (existingSetting?.value) {
        const storedProfile: unknown = JSON.parse(existingSetting.value);
        if (
          storedProfile &&
          typeof storedProfile === "object" &&
          !Array.isArray(storedProfile)
        ) {
          profile = storedProfile as Record<string, unknown>;
        }
      }

      Object.assign(profile, {
        dob: data.dob,
        gender: data.gender,
        maritalStatus: data.maritalStatus,
        bloodGroup: data.bloodGroup,
        personalEmail: data.personalEmail,
        personalPhone: data.personalPhone,
        alternatePhone: data.alternatePhone,
        currentAddress: data.currentAddress,
        permanentAddress: data.permanentAddress,
        emergencyContactName: data.emergencyContactName,
        emergencyRelationship: data.emergencyRelationship,
        emergencyContactPhone: data.emergencyContactPhone,
        alternateEmergencyContactPhone: data.alternateEmergencyContactPhone,
        emergencyContactAddress: data.emergencyContactAddress,
      });
      if (data.profilePicUrl !== undefined) {
        profile.profilePicUrl = data.profilePicUrl;
      }

      await tx.user.update({
        where: { id: session.user.id },
        data: { name },
      });
      await tx.systemSetting.upsert({
        where: { key: settingKey },
        create: {
          key: settingKey,
          category: "EMPLOYEE_PROFILE",
          value: JSON.stringify(profile),
        },
        update: { value: JSON.stringify(profile) },
      });
    });

    revalidatePath("/profile");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update profile details.",
    };
  }
}
