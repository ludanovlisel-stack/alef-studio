"use client"

import { useRouter } from "next/navigation"
import { ChevronDown } from "lucide-react"

interface Student {
  id: string
  firstName: string
  lastName: string
}

interface StudentSelectorProps {
  students: Student[]
  selectedId: string
  basePath: string
}

export function StudentSelector({ students, selectedId, basePath }: StudentSelectorProps) {
  const router = useRouter()

  if (students.length <= 1) return null

  return (
    <div className="relative max-w-full">
      <select
        aria-label="Ученик"
        defaultValue={selectedId}
        onChange={(e) => router.push(`${basePath}?student=${e.target.value}`)}
        className="max-w-full min-h-11 truncate appearance-none bg-white border rounded-card ps-3 pe-8 py-2 text-small font-medium cursor-pointer focus:outline-none focus:ring-2 focus:ring-violet-200"
      >
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.firstName} {s.lastName}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute end-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
    </div>
  )
}
