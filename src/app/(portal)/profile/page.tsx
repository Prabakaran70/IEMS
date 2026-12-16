import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ProfileClient,
  type EmployeeProfileSettings,
} from "./profile-client";

export const metadata = {
  title: "My Profile | RupeeApex HRMS",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }

  const [employee, profileSetting] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        roleLevel: true,
        createdAt: true,
        designation: {
          select: {
            title: true,
            roleLevel: true,
          },
        },
        department: {
          select: {
            name: true,
            code: true,
          },
        },
        branch: {
          select: {
            name: true,
            code: true,
            cluster: {
              select: {
                name: true,
              },
            },
          },
        },
        appRole: {
          select: {
            name: true,
          },
        },
        managedCluster: {
          select: {
            name: true,
          },
        },
        product: {
          select: {
            name: true,
          },
        },
      },
    }),
    prisma.systemSetting.findUnique({
      where: { key: `emp_profile_${session.user.id}` },
      select: { value: true },
    }),
  ]);

  if (!employee) {
    redirect("/dashboard");
  }

  let profile: EmployeeProfileSettings = {};
  if (profileSetting?.value) {
    try {
      profile = JSON.parse(profileSetting.value) as EmployeeProfileSettings;
    } catch {
      profile = {};
    }
  }

  return <ProfileClient employee={employee} profile={profile} />;
}
