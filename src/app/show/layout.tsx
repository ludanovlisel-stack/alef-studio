import { SceneBackdrop } from "@/components/brand/SceneBackdrop"

// The shared screen sits over the calm, blurred landscape: no menus, no names, nothing that moves
export default function ShowLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <SceneBackdrop variant="lesson" />
      {children}
    </div>
  )
}
