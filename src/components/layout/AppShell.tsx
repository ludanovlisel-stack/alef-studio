"use client"

import { useState, useCallback } from "react"
import { Sidebar } from "./sidebar"
import { Header } from "./header"
import { cn } from "@/lib/utils"

interface AppShellProps {
  role: "teacher" | "student"
  displayName?: string
  children: React.ReactNode
}

export function AppShell({ role, displayName, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  const openDrawer = useCallback(() => setDrawerOpen(true), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      {/* Sidebar — always visible on lg+, slide-in drawer on mobile */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 lg:z-auto",
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <Sidebar
          role={role}
          studentName={role === "student" ? displayName : undefined}
          teacherName={role === "teacher" ? displayName : undefined}
          onNavClick={closeDrawer}
          forceExpanded={drawerOpen}
        />
      </div>

      {/* Main area */}
      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <Header role={role} onMenuClick={openDrawer} />
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="min-h-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
