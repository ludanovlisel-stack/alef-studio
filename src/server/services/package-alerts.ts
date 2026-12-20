import { db } from "@/server/db"
import { escapeHtml, notifyUser, siteUrl } from "@/server/services/notify"
import { studentPackages } from "@/server/services/lesson-packages"
import { waLink, waNumber } from "@/lib/whatsapp"

// When a student's paid lessons run low — one lesson left, or none — the teacher and the student
// hear about it once per package (Telegram; the student's cabinet card says it too).
// Called from the reminders cron once an hour in the daytime. Sent alerts are kept in the audit log,
// which is never cleared, so a package is never announced twice.

const ACTION = "PACKAGE_LOW_ALERT"

export async function packageAlerts(now = new Date()) {
  const students = await db.studentProfile.findMany({
    where: { lessonPackages: { some: { deletedAt: null } }, user: { deletedAt: null } },
    select: {
      id: true, firstName: true, lastName: true, whatsapp: true, phone: true, userId: true,
      teacher: { select: { userId: true } },
    },
  })
  let sent = 0
  for (const st of students) {
    const { packages, current } = await studentPackages(st.id, now)
    const last = packages[packages.length - 1]
    // A package with one lesson left, or the last package used up / expired with nothing newer
    const pkg = current ? (current.left === 1 ? current : null) : last ?? null
    if (!pkg) continue
    const done = await db.auditLog.count({ where: { action: ACTION, entity: "LessonPackage", entityId: pkg.id } })
    if (done) continue
    await db.auditLog.create({
      data: { userId: st.userId, action: ACTION, entity: "LessonPackage", entityId: pkg.id, after: { left: pkg.left, state: pkg.state } },
    })

    const name = escapeHtml(`${st.firstName} ${st.lastName}`.trim())
    const out = pkg.left === 0
    const why = pkg.state === "expired" ? "срок пакета закончился" : out ? "оплаченные уроки закончились" : "остался 1 оплаченный урок"
    const studentText = out
      ? "Оплаченные уроки закончились. Чтобы продолжить занятия, оплатите новый пакет."
      : "В вашем пакете остался 1 оплаченный урок. Чтобы занятия шли без перерыва, оплатите новый пакет."

    const number = waNumber(st.whatsapp) ?? waNumber(st.phone)
    const buttons = [[{ text: "Карточка ученика", url: siteUrl(`/teacher/students/${st.id}`) }]]
    if (number) buttons.push([{ text: "💬 Напомнить в WhatsApp", url: waLink(number, `Здравствуйте! ${studentText} Цены и оплата: ${siteUrl("/prices")}`) }])
    await notifyUser(st.teacher.userId, "reminders", `📦 <b>${name}</b>: ${why}.`, undefined, buttons)
    await notifyUser(st.userId, "reminders", `📦 ${studentText}`, { label: "Цены и оплата", path: "/prices" })
    sent++
  }
  return sent
}
