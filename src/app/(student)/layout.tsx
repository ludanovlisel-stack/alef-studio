export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppShell } from "@/components/layout/AppShell";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || session.user.role !== "STUDENT") {
    redirect("/login");
  }

  const profile = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, firstName: true, lastName: true },
  });

  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : session.user.email ?? undefined;

  return (
    <AppShell role="student" displayName={displayName}>
      {children}
    </AppShell>
  );
}
