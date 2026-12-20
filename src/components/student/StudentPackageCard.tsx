import { Package } from "lucide-react"
import { packageEnds, studentPackages, type PackagesSummary } from "@/server/services/lesson-packages"

/** How many paid lessons the student has left. Nothing is shown to a student without packages. */
export async function StudentPackageCard({ studentId, className = "" }: { studentId: string; className?: string }) {
  return <StudentPackageView summary={await studentPackages(studentId)} className={className} />
}

export function StudentPackageView({ summary, className = "" }: { summary: PackagesSummary; className?: string }) {
  const { packages, current } = summary
  if (!packages.length) return null
  const last = packages[packages.length - 1]
  return (
    <section aria-labelledby="pkg-title" className={`lx-glass lx-rim p-5 sm:p-6 ${className}`}>
      <h2 id="pkg-title" className="flex items-center gap-2 text-small font-semibold text-lx-text">
        <Package className="h-4 w-4 text-lx-sand" aria-hidden /> Оплаченные уроки
      </h2>
      {current ? (
        <>
          <p className="mt-2 font-display text-h2 leading-none text-lx-text">
            Осталось {current.left} <span className="whitespace-nowrap text-title text-muted-foreground">из {current.lessons}</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-lx-cream/10" role="progressbar" aria-valuemin={0}
            aria-valuemax={current.lessons} aria-valuenow={current.lessons - current.left} aria-label="Использовано уроков">
            <div className="h-full rounded-full bg-lx-sand" style={{ width: `${((current.lessons - current.left) / current.lessons) * 100}%` }} />
          </div>
          <p className="mt-2 text-small text-muted-foreground">
            {current.lessons === 1 ? "Разовое занятие" : `Пакет из ${current.lessons} занятий`} · действует {packageEnds(current.expiresAt)}
          </p>
          {current.left === 1 && (
            <p className="mt-2 text-small text-lx-text">
              Остался последний оплаченный урок. Чтобы занятия шли без перерыва, оплатите новый пакет на странице{" "}
              <a href="/prices" className="font-semibold text-lx-sand underline underline-offset-4">«Цены»</a>.
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 text-small text-muted-foreground">
          {last.state === "expired"
            ? `Срок пакета закончился (${packageEnds(last.expiresAt)}).`
            : "Все оплаченные уроки пройдены."} Чтобы продолжить занятия, оплатите новый пакет на странице «Цены» или напишите преподавателю.
        </p>
      )}
    </section>
  )
}
