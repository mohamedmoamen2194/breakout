import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  // Run the user row and the active organization membership in parallel so
  // authentication costs a single database round-trip wave.
  const [user, membership] = await Promise.all([
    db.user.findUnique({
      where: { id: session.userId },
      include: {
        profile: true,
        personalSettings: true,
      },
    }),
    db.organizationMembership.findFirst({
      where: { userId: session.userId, status: "ACTIVE" },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!user) return null;

  return {
    ...user,
    memberships: membership ? [membership] : [],
  };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE") {
    redirect("/login");
  }
  return user;
}

export async function requireUserLite() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      timezone: true,
      status: true,
      personalSettings: true,
    },
  });

  if (!user || user.status !== "ACTIVE") {
    redirect("/login");
  }

  return user;
}
