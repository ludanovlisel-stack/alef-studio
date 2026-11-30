export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { AppShell } from "@/components/layout/AppShell";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user || session.user.role !== "TEACHER") {
    redirect("/login");
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { name: true },
  });

  return (
    <AppShell role="teacher" displayName={user?.name ?? session.user.email ?? undefined}>
      {children}
    </AppShell>
  );
}
