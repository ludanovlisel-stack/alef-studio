"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { IconRail } from "@/components/shell/IconRail"
import { MobileNav } from "@/components/shell/MobileNav"
import { useLocale } from "@/components/shell/use-locale"
import { useMediaQuery, usePref } from "@/components/shell/prefs"
import { useUnreadMessages } from "@/components/shell/use-unread"

interface AppShellProps {
  role: "teacher" | "student"
  displayName?: string
  sidebar?: React.ReactNode
  layout?: "bento" | "panel"
  /** Students preparing for YAEL get the practice exams in the menu */
  yaelPrep?: boolean
  /** The student has a school grade or prepares for the bagrut */
  school?: boolean
  children: React.ReactNode
}

// Dashboards and the lesson workspace lay out their own bento panels; every other page sits on one white working surface
const BENTO_ROUTES = [/^\/student$/, /^\/teacher$/, /^\/student\/lessons\/[^/]+$/]
// A lesson is studied full screen: the program panel opens only as an overlay drawer
const FOCUS_ROUTES = [/^\/student\/lessons\/[^/]+$/, /^\/student\/yael\/(?!attempts)[^/]+$/]

export function AppShell({ role, displayName, sidebar, layout, yaelPrep, school, children }: AppShellProps) {
  const pathname = usePathname()
  const [locale, setLocale] = useLocale()
  const [panelPref, setPanelPref] = usePref<"open" | "closed">("program-panel", "open")
  const isLg = useMediaQuery("(min-width: 1024px)", true)
  const unread = useUnreadMessages()
  // The drawer belongs to the page it was opened on, so navigating closes it
  const [drawerPath, setDrawerPath] = useState<string | null>(null)
  const drawerOpen = drawerPath === pathname
  const setDrawerOpen = (open: boolean) => setDrawerPath(open ? pathname : null)
  const hasSidebar = !!sidebar
  const focus = FOCUS_ROUTES.some((re) => re.test(pathname))
  const docked = isLg && !focus

  function toggleSidebar() {
    if (docked) setPanelPref(panelPref === "open" ? "closed" : "open")
    else setDrawerOpen(!drawerOpen)
  }

  const bento = layout ? layout === "bento" : BENTO_ROUTES.some((re) => re.test(pathname))
  const showPanel = hasSidebar && panelPref === "open" && !focus

  return (
    <div className={cn("flex min-h-dvh bg-shell-outer", !focus && "shell-outer", focus ? "md:p-3" : "md:p-6 xl:p-8")}>
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1800px] grid-cols-1 overflow-hidden md:grid-rows-[minmax(0,1fr)] bg-shell md:grid-cols-[76px_minmax(0,1fr)] md:rounded-[30px] md:border-[1.5px] md:border-white md:shadow-[var(--ds-shell-shadow)]",
          focus ? "md:h-[calc(100dvh-1.5rem)]" : "shell-frame md:h-[calc(100dvh-3rem)] xl:h-[calc(100dvh-4rem)]",
          showPanel && "lg:grid-cols-[76px_minmax(270px,28%)_minmax(0,1fr)] xl:grid-cols-[76px_minmax(290px,26%)_minmax(0,1fr)]",
        )}
      >
        <IconRail
          yaelPrep={yaelPrep}
          school={school}
          role={role}
          displayName={displayName}
          locale={locale}
          onLocaleChange={setLocale}
          hasSidebar={hasSidebar}
          sidebarOpen={docked ? showPanel : drawerOpen}
          unread={unread}
          onToggleSidebar={toggleSidebar}
        />

        {showPanel && (
          <aside className="hidden min-h-0 overflow-y-auto scrollbar-thin bg-shell lg:block" aria-label={role === "teacher" ? "Ученики и уроки" : "Программа обучения"}>
            {sidebar}
          </aside>
        )}

        <main className="ds-main min-h-0 min-w-0 overflow-y-auto scrollbar-thin pb-20 md:pb-0">
          {bento ? (
            <div className="min-h-full p-2 md:p-1.5 lg:h-full">{children}</div>
          ) : (
            <div className="flex min-h-full flex-col p-2 md:p-1.5">
              <div className="min-h-[calc(100dvh-6rem)] flex-1 rounded-[24px] bg-surface md:min-h-0">{children}</div>
            </div>
          )}
        </main>
      </div>

      {hasSidebar && drawerOpen && (
        <div className={cn("fixed inset-0 z-50", !focus && "lg:hidden")} role="dialog" aria-modal="true">
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[min(360px,calc(100vw-60px))] md:inset-y-6 md:start-[100px]">
            <div className="h-full overflow-y-auto bg-shell shadow-[var(--ds-shell-shadow)] md:rounded-[24px]">{sidebar}</div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Закрыть панель"
              className="absolute -end-12 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-[var(--ds-card-shadow)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <MobileNav unread={unread} role={role} yaelPrep={yaelPrep} school={school} locale={locale} onLocaleChange={setLocale} hasSidebar={hasSidebar} onOpenSidebar={() => setDrawerOpen(true)} />
    </div>
  )
}
