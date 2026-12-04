export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { loadStudentHome } from "@/server/services/student-dashboard";
import { StudentHome } from "@/components/dashboard/StudentHome";

export const metadata = { title: "Мой кабинет" };

export default async function StudentDashboard() {
  const session = await auth();
  const result = await loadStudentHome(session!.user.id);
  if ("redirect" in result) redirect(result.redirect);
  return <StudentHome data={result.data} />;
}
