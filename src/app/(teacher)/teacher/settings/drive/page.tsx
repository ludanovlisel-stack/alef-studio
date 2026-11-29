import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { getDriveConnection } from "@/lib/drive"
import { DrivePage } from "@/components/drive/DrivePage"

export default async function DriveSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>
}) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const sp = await searchParams
  const connection = await getDriveConnection(session.user.id)
  const hasCredentials = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

  return (
    <DrivePage
      connected={!!connection}
      driveEmail={connection?.email ?? null}
      lastSyncAt={connection?.lastSyncAt?.toISOString() ?? null}
      hasCredentials={hasCredentials}
      flash={sp.connected ? "connected" : sp.error ? sp.error : null}
    />
  )
}
