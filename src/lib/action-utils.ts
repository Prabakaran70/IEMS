import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { RoleLevel } from "@prisma/client";

export interface ActionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function requireSuperAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    throw new Error("Unauthorized: Authentication required");
  }
  if (session.user.roleLevel !== RoleLevel.SUPER_ADMIN) {
    throw new Error("Unauthorized: Super Admin permissions required");
  }
  return session.user;
}

export async function getScopedSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return null;
  }
  return session.user;
}
