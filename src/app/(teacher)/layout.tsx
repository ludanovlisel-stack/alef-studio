export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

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
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar role="teacher" teacherName={user?.name ?? session.user.email ?? undefined} />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Header role="teacher" />
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="min-h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
