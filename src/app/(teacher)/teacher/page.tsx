export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation"
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { loadTeacherHome } from "@/server/services/teacher-dashboard";
import { TeacherHome } from "@/components/dashboard/TeacherHome";

export const metadata = { title: "Обзор" };

export default async function TeacherDashboard({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>
}) {
  const session = await auth();
  // The page checks the role itself, not only the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login");
  const { group } = await searchParams;

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session!.user.id },
    select: { id: true },
  });

  if (!teacher) {
    return (
      <div className="lx-glass lx-rim flex min-h-full items-center justify-center p-8">
        <div className="max-w-2xl space-y-4 text-center">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Добро пожаловать в LexIvrit</h1>
          <p className="text-lx-muted">Профиль преподавателя ещё не настроен.</p>
          <Button asChild paw><Link href="/teacher/settings">Настроить профиль</Link></Button>
        </div>
      </div>
    );
  }

  const data = await loadTeacherHome(
    teacher.id,
    group === "children" ? "children" : group === "adults" ? "adults" : "all",
  );
  return <TeacherHome data={data} />;
}
