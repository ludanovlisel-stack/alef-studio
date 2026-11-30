export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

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
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar role="student" studentName={displayName} />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header role="student" />
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="min-h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
