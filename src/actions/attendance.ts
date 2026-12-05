"use server";

import { z } from "zod";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AttendanceStatus, AttendanceType, RoleLevel } from "@prisma/client";
import { calculateDistanceMeters } from "@/lib/geo";
import { getTodayDateBounds } from "@/lib/leave-approval-utils";
import { isLateCheckIn } from "@/lib/attendance-time";

export interface AttendanceActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

const punchSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  selfieBase64: z.string().min(10, "Selfie snapshot is required"),
  address: z.string().optional().nullable(),
});

/**
 * Saves a base64 image data URL to public/uploads/selfies/ and returns its public URL.
 */
async function saveSelfieToDisk(
  base64Data: string,
  userId: string,
  type: "in" | "out"
): Promise<string> {
  try {
    const uploadsDir = path.join(process.cwd(), "public", "uploads", "selfies");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // Strip prefix: e.g. "data:image/jpeg;base64,"
    const base64Image = base64Data.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Image, "base64");

    const timestamp = Date.now();
    const filename = `${userId}-${type}-${timestamp}.jpg`;
    const filePath = path.join(uploadsDir, filename);

    await fs.promises.writeFile(filePath, buffer);
    return `/uploads/selfies/${filename}`;
  } catch (err) {
    console.error("Failed to save selfie to disk, falling back to data URL:", err);
    return base64Data;
  }
}

/** Converts the company-local calendar date to UTC midnight for @db.Date matching. */
function getTodayDateOnly(dateString: string): Date {
  return new Date(`${dateString}T00:00:00.000Z`);
}

export async function punchInAction(
  formData: unknown
): Promise<AttendanceActionResponse> {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized: Active session required" };
    }

    const parsed = punchSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: "Invalid punch payload or missing GPS coordinates" };
    }

    const { latitude, longitude, selfieBase64, address } = parsed.data;

    // Fetch user with assigned branch
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: {
        branch: true,
      },
    });

    if (!user) {
      return { success: false, error: "Employee account not found" };
    }

    // Validate Branch Geofence if branch is assigned (Super Admin has global punch access)
    if (user.branch && session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
      const distance = calculateDistanceMeters(
        latitude,
        longitude,
        user.branch.latitude,
        user.branch.longitude
      );

      if (distance > user.branch.geofenceRadiusMeters) {
        return {
          success: false,
          error: `Geofence validation failed. You are ${distance}m away from ${user.branch.name}. Allowed radius is ${user.branch.geofenceRadiusMeters}m.`,
        };
      }
    }

    const now = new Date();
    const todayBounds = getTodayDateBounds(now);
    const todayDate = getTodayDateOnly(todayBounds.todayDateStr);
    const todayStart = todayBounds.queryStart;
    const todayEnd = todayBounds.queryEnd;

    // Check if attendance record already exists for today
      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          userId: user.id,
          OR: [
            { date: todayDate },
            { punchInTime: { gte: todayStart, lte: todayEnd } },
          ],
        },
      });

      if(existingAttendance) {
        return {
          success: false,
          error: "You have already punched in for today.",
        };
      }

    // Store selfie
    const selfieUrl = await saveSelfieToDisk(selfieBase64, user.id, "in");

      const initialStatus = isLateCheckIn(now)
        ? AttendanceStatus.LATE
        : AttendanceStatus.PRESENT;

      const attendance = await prisma.attendance.create({
        data: {
          userId: user.id,
          date: todayDate,
          punchInTime: now,
          punchInSelfieUrl: selfieUrl,
          punchInLat: latitude,
          punchInLng: longitude,
          punchInAddress: address || null,
          type: AttendanceType.REGULAR,
          status: initialStatus,
        },
      });

      revalidatePath("/attendance");
    revalidatePath("/dashboard");

    return {
        success: true,
        data: attendance,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to record punch-in";
      return { success: false, error: message };
    }
  }

export async function punchOutAction(
    formData: unknown
  ): Promise<AttendanceActionResponse> {
    try {
      const session = await getServerSession(authOptions);
      if (!session?.user?.id) {
        return { success: false, error: "Unauthorized: Active session required" };
      }

      const parsed = punchSchema.safeParse(formData);
      if (!parsed.success) {
        return { success: false, error: "Invalid punch payload or missing GPS coordinates" };
      }

      const { latitude, longitude, selfieBase64, address } = parsed.data;

      // Fetch user with assigned branch
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        include: {
          branch: true,
        },
      });

      if (!user) {
        return { success: false, error: "Employee account not found" };
      }

      // Check if employee has an active approved On-Duty request for today
      const now = new Date();
      const todayBounds = getTodayDateBounds(now);
      const todayStart = todayBounds.queryStart;
      const todayEnd = todayBounds.queryEnd;

      const approvedOD = await prisma.onDutyRequest.findFirst({
        where: {
          userId: user.id,
          status: "APPROVED",
          createdAt: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      // Geofencing verification on punch-out:
      // If approved On-Duty exists: WAIVE the branch geofence validation.
      // If NO approved On-Duty exists: STRICTLY enforce the branch geofence (Super Admin exempt).
      if (!approvedOD && user.branch && session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
        const distance = calculateDistanceMeters(
          latitude,
          longitude,
          user.branch.latitude,
          user.branch.longitude
        );

        if (distance > user.branch.geofenceRadiusMeters) {
          return {
            success: false,
            error: `Geofence validation failed. You are ${distance}m away from ${user.branch.name}. Allowed radius is ${user.branch.geofenceRadiusMeters}m.`,
          };
        }
      }

      const todayDate = getTodayDateOnly(todayBounds.todayDateStr);

      // Fetch existing attendance record
        const existingAttendance = await prisma.attendance.findFirst({
          where: {
            userId: user.id,
            OR: [
              { date: todayDate },
              { punchInTime: { gte: todayStart, lte: todayEnd } },
            ],
          },
          orderBy: {
            createdAt: "desc",
          },
        });

        if(!existingAttendance) {
          return {
            success: false,
            error: "No punch-in record found for today. You must punch in first.",
          };
        }

    if(existingAttendance.punchOutTime) {
          return {
            success: false,
            error: "Shift already completed. You have already punched out for today.",
          };
    }

    // Save punch-out selfie
    const selfieUrl = await saveSelfieToDisk(selfieBase64, user.id, "out");
    const punchOutTime = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      // If approved On-Duty exists, mark it as COMPLETED
      if (approvedOD) {
        await tx.onDutyRequest.update({
          where: { id: approvedOD.id },
          data: {
            status: "COMPLETED",
          },
        });
      }

      return await tx.attendance.update({
        where: { id: existingAttendance.id },
        data: {
          punchOutTime,
          punchOutSelfieUrl: selfieUrl,
          punchOutLat: latitude,
          punchOutLng: longitude,
          punchOutAddress:
            address ||
            (approvedOD
              ? `Field Verification: ${approvedOD.destination}`
              : null),
          type: approvedOD ? AttendanceType.ON_DUTY : existingAttendance.type,
        },
      });
    });

    revalidatePath("/attendance");
    revalidatePath("/on-duty");
    revalidatePath("/dashboard");

    revalidatePath("/attendance");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: updated,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to record punch-out";
    return { success: false, error: message };
  }
}
