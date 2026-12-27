"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"
import { TopBar } from "@/components/shell/TopBar"
import { SideNav } from "@/components/shell/SideNav"
import { MobileNav } from "@/components/shell/MobileNav"
import { useLocale } from "@/components/shell/use-locale"
import { useMediaQuery, usePref } from "@/components/shell/prefs"
import { useUnreadMessages } from "@/components/shell/use-unread"
import "@/app/cabinet-sea.css"

interface AppShellProps {
  role: "teacher" | "student"
  displayName?: string
  sidebar?: React.ReactNode
  layout?: "bento" | "panel"
  /** Students preparing for YAEL get the practice exams in the menu */
  yaelPrep?: boolean
  /** The student has a school grade or prepares for the bagrut */
  school?: boolean
  /** Full-screen study mode; by default it follows the route */
  focus?: boolean
  children: React.ReactNode
}

// Dashboards and the lesson workspace lay out their own glass panels; every other page sits on one glass working surface
const BENTO_ROUTES = [/^\/student$/, /^\/teacher$/, /^\/student\/lessons\/[^/]+$/]
// A lesson is studied full screen over the blurred landscape: the program opens only as a drawer
const FOCUS_ROUTES = [/^\/student\/lessons\/[^/]+$/, /^\/student\/yael\/(?!attempts)[^/]+$/]

export function AppShell({ role, displayName, sidebar, layout, yaelPrep, school, focus: focusProp, children }: AppShellProps) {
  const pathname = usePathname()
  const [locale, setLocale] = useLocale()
  // The teacher keeps her previous choice; for students the programme panel starts folded, as in the new cabinet
  const [panelPref, setPanelPref] = usePref<"open" | "closed">(
    role === "teacher" ? "program-panel" : "program-panel-v2",
    role === "teacher" ? "open" : "closed",
  )
  const isXl = useMediaQuery("(min-width: 1280px)", true)
  const unread = useUnreadMessages()
  // The drawer belongs to the page it was opened on, so navigating closes it
  const [drawerPath, setDrawerPath] = useState<string | null>(null)
  const drawerOpen = drawerPath === pathname
  const setDrawerOpen = (open: boolean) => setDrawerPath(open ? pathname : null)
  const hasSidebar = !!sidebar
  const focus = focusProp ?? FOCUS_ROUTES.some((re) => re.test(pathname))
  const docked = isXl && !focus

  function toggleSidebar() {
    if (docked) setPanelPref(panelPref === "open" ? "closed" : "open")
    else setDrawerOpen(!drawerOpen)
  }

  // The adult student's and the teacher's cabinets wear the sea of the home page (children have their own shells)
  const sea = role === "student" || role === "teacher"
  useEffect(() => {
    if (!sea) return
    // on <html> too, so menus and dialogs opened in a portal take the same glass
    document.documentElement.classList.add("lx-cab-sea")
    return () => document.documentElement.classList.remove("lx-cab-sea")
  }, [sea])

  const bento = layout ? layout === "bento" : BENTO_ROUTES.some((re) => re.test(pathname))
  const showPanel = hasSidebar && panelPref === "open" && !focus

  return (
    <div className={cn("relative min-h-dvh", sea && "lx-cab-sea")}>
      {sea ? (
        <>
          <div className="lx-cab-sea-bg" aria-hidden="true" />
          <div className="lx-cab-room" data-focus={focus || undefined} data-room={role === "teacher" ? "lessons" : undefined} aria-hidden="true" />
        </>
      ) : (
        <SceneBackdrop variant={focus ? "lesson" : "app"} />
      )}

      <TopBar
        role={role}
        displayName={displayName}
        locale={locale}
        onLocaleChange={setLocale}
        unread={unread}
        hasSidebar={hasSidebar}
        sidebarOpen={docked ? showPanel : drawerOpen}
        onToggleSidebar={toggleSidebar}
      />

      <div
        className={cn(
          "mx-auto grid w-full max-w-[1760px] grid-cols-1 items-start gap-4 px-3 pb-[calc(var(--lx-bar)+24px)] sm:px-5 lg:px-7 lg:pb-10",
          !focus && "lg:grid-cols-[236px_minmax(0,1fr)]",
          !focus && showPanel && "xl:grid-cols-[236px_minmax(300px,340px)_minmax(0,1fr)]",
        )}
      >
        {!focus && (
          <aside
            className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto scrollbar-thin lg:block"
            aria-label={role === "teacher" ? "Меню преподавателя" : "Меню ученика"}
          >
            <SideNav role={role} locale={locale} yaelPrep={yaelPrep} school={school} unread={unread} />
          </aside>
        )}

        {showPanel && (
          <aside
            className="lx-glass sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto scrollbar-thin xl:block"
            aria-label={role === "teacher" ? "Ученики и уроки" : "Программа обучения"}
          >
            {sidebar}
          </aside>
        )}

        <main className="ds-main min-w-0">
          {bento ? (
            children
          ) : (
            <div className="lx-glass lx-rim min-h-[calc(100dvh-8rem)] overflow-hidden [&:has([data-savebar])]:overflow-clip">{children}</div>
          )}
        </main>
      </div>

      {hasSidebar && drawerOpen && (
        <div
          className={cn("fixed inset-0 z-50", !focus && "xl:hidden")}
          role="dialog"
          aria-modal="true"
          aria-label={role === "teacher" ? "Ученики и уроки" : "Моя программа"}
        >
          <button type="button" aria-label="Закрыть" className="absolute inset-0 bg-[rgba(2,16,19,0.6)] backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[min(380px,calc(100vw-56px))] md:inset-y-4 md:start-4">
            <div className="lx-glass h-full overflow-y-auto scrollbar-thin !rounded-none !bg-[rgba(6,40,44,0.97)] md:!rounded-[22px]">{sidebar}</div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Закрыть панель"
              className="lx-btn-ghost absolute -end-12 top-3 flex h-10 w-10 items-center justify-center rounded-full"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <MobileNav
        unread={unread}
        role={role}
        yaelPrep={yaelPrep}
        school={school}
        locale={locale}
        onLocaleChange={setLocale}
        hasSidebar={hasSidebar}
        onOpenSidebar={() => setDrawerOpen(true)}
      />
    </div>
  )
}
