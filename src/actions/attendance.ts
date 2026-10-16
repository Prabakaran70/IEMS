"use server";

import { z } from "zod";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AttendanceStatus, AttendanceType } from "@prisma/client";
import { calculateDistanceMeters, reverseGeocode } from "@/lib/geo";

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

/**
 * Normalizes a Date to midnight (date-only) for @db.Date matching
 */
function getTodayDateOnly(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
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

    // Validate Branch Geofence if branch is assigned
    if (user.branch) {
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

    const todayDate = getTodayDateOnly();

    // Check if attendance record already exists for today
    const existingAttendance = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: user.id,
          date: todayDate,
        },
      },
    });

    if (existingAttendance) {
      return {
        success: false,
        error: "You have already punched in for today.",
      };
    }

    // Block punch-in if employee has an approved leave today
    const activeLeave = await prisma.leaveRequest.findFirst({
      where: {
        userId: user.id,
        status: "APPROVED",
        startDate: { lte: todayDate },
        endDate: { gte: todayDate },
      },
    });

    if (activeLeave) {
      return {
        success: false,
        error: `Attendance check-in blocked: You are on approved ${activeLeave.leaveType} leave today.`,
      };
    }

    // Store selfie
    const selfieUrl = await saveSelfieToDisk(selfieBase64, user.id, "in");

    // Late Calculation: If punch time is after 09:30 AM, mark status = 'LATE', else 'PRESENT'
    const punchTime = new Date();
    const hours = punchTime.getHours();
    const minutes = punchTime.getMinutes();
    const isLate = hours > 9 || (hours === 9 && minutes > 30);
    const initialStatus = isLate ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;

    // Resolve human-readable physical address from GPS coordinates
    let resolvedAddress = address;
    if (!resolvedAddress || resolvedAddress.includes("Perimeter")) {
      resolvedAddress = await reverseGeocode(latitude, longitude);
    }

    const attendance = await prisma.attendance.create({
      data: {
        userId: user.id,
        date: todayDate,
        punchInTime: punchTime,
        punchInSelfieUrl: selfieUrl,
        punchInLat: latitude,
        punchInLng: longitude,
        punchInAddress: resolvedAddress || null,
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
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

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
    // If NO approved On-Duty exists: STRICTLY enforce the 100m branch geofence.
    if (!approvedOD && user.branch) {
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

    const todayDate = getTodayDateOnly();

    // Fetch existing attendance record
    const existingAttendance = await prisma.attendance.findUnique({
      where: {
        userId_date: {
          userId: user.id,
          date: todayDate,
        },
      },
    });

    if (!existingAttendance) {
      return {
        success: false,
        error: "No punch-in record found for today. You must punch in first.",
      };
    }

    if (existingAttendance.punchOutTime) {
      return {
        success: false,
        error: "Shift already completed. You have already punched out for today.",
      };
    }

    // Save punch-out selfie
    const selfieUrl = await saveSelfieToDisk(selfieBase64, user.id, "out");
    const punchOutTime = new Date();

    // Resolve human-readable physical address from GPS coordinates
    let resolvedAddress = address;
    if (!resolvedAddress || resolvedAddress.includes("Perimeter")) {
      resolvedAddress = await reverseGeocode(latitude, longitude);
    }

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
            resolvedAddress ||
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

export async function resolveAttendanceAddressAction(
  attendanceId: string,
  type: "IN" | "OUT",
  lat: number,
  lng: number
): Promise<{ address: string }> {
  try {
    const address = await reverseGeocode(lat, lng);
    if (address && !address.includes(lat.toFixed(4))) {
      if (type === "IN") {
        await prisma.attendance.update({
          where: { id: attendanceId },
          data: { punchInAddress: address },
        });
      } else {
        await prisma.attendance.update({
          where: { id: attendanceId },
          data: { punchOutAddress: address },
        });
      }
    }
    return { address };
  } catch {
    return { address: `${lat.toFixed(6)}, ${lng.toFixed(6)}` };
  }
}

