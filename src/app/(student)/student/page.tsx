export const dynamic = "force-dynamic"

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { loadStudentHome } from "@/server/services/student-dashboard";
import { StudentHome } from "@/components/dashboard/StudentHome";
import KidsMapPage from "./kids/page";
import MissionsMapPage from "./missions/page";

export const metadata = { title: "Мой кабинет" };

export default async function StudentDashboard() {
  const session = await auth();
  const result = await loadStudentHome(session!.user.id);
  if ("redirect" in result) {
    // A child's own map is shown here at once: a redirect cost a phone one more trip to the server before the
    // first picture (audit 12.12.2026). The links on the map lead to /student/kids/… and /student/missions/… as before
    if (result.redirect === "/student/kids") return <KidsMapPage />;
    if (result.redirect === "/student/missions") return <MissionsMapPage />;
    redirect(result.redirect);
  }
  return <StudentHome data={result.data} />;
}
