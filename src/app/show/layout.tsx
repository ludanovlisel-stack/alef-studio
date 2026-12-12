import "@/app/cabinet-sea.css"
import { SeaHtml } from "@/components/layout/SeaHtml"

// The shared screen sits in the teacher's classroom by the sea, blurred and darkened like a lesson in the cabinet:
// no menus, no names, nothing that moves
export default function ShowLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lx-cab-sea relative isolate min-h-dvh">
      <SeaHtml />
      <div className="lx-cab-sea-bg" aria-hidden="true" />
      <div className="lx-cab-room" data-focus="" data-room="lessons" aria-hidden="true" />
      {children}
    </div>
  )
}
