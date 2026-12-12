"use client"

import { useState, useSyncExternalStore } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { DriveFileBrowser } from "./DriveFileBrowser"
import {
  HardDrive, Link2, Unlink, AlertCircle, CheckCircle2, Settings
} from "lucide-react"

type Props = {
  connected: boolean
  driveEmail: string | null
  lastSyncAt: string | null
  hasCredentials: boolean
  flash: string | null
}

/** The site's address: empty in the server's HTML, filled in the browser, so the two never differ (React #418, audit B-09) */
const noSubscribe = () => () => {}
function useOrigin() {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => "")
}

export function DrivePage({ connected, driveEmail, lastSyncAt, hasCredentials, flash }: Props) {
  const router = useRouter()
  const origin = useOrigin()
  const [disconnecting, setDisconnecting] = useState(false)
  const [showBrowser, setShowBrowser] = useState(connected)

  async function disconnect() {
    if (!confirm("Отключить Google Drive? Уже импортированные материалы останутся.")) return
    setDisconnecting(true)
    try {
      await fetch("/api/drive/disconnect", { method: "POST" })
      toast.success("Google Drive отключён")
      router.refresh()
    } catch {
      toast.error("Ошибка")
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <HardDrive className="h-6 w-6" /> Google Drive
        </h1>
        <p className="text-muted-foreground">Подключите Drive для импорта учебных материалов</p>
      </div>

      {flash === "connected" && (
        <div className="flex items-center gap-2 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 px-4 py-3 text-green-800 dark:text-green-400 text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Google Drive успешно подключён!
        </div>
      )}
      {flash && flash !== "connected" && (
        <div className="flex items-center gap-2 rounded-xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-destructive text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {flash === "access_denied" ? "Доступ отклонён" : "Ошибка подключения. Попробуйте снова."}
        </div>
      )}

      {/* Connection status card */}
      <div className="rounded-xl border bg-card p-5">
        {!hasCredentials ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">Google OAuth не настроен</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Добавьте <code className="font-mono text-xs bg-muted px-1 py-0.5 rounded">GOOGLE_CLIENT_ID</code> и{" "}
              <code className="font-mono text-xs bg-muted px-1 py-0.5 rounded">GOOGLE_CLIENT_SECRET</code> в <code className="font-mono text-xs bg-muted px-1 py-0.5 rounded">.env.local</code>.
            </p>
            <div className="rounded-lg bg-muted p-4 text-sm space-y-2">
              <p className="font-medium">Как получить:</p>
              <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                <li>Откройте <strong>console.cloud.google.com</strong></li>
                <li>Создайте проект → APIs &amp; Services → Enable APIs → Google Drive API</li>
                <li>OAuth consent screen → External → добавьте scope: drive.readonly</li>
                <li>Credentials → OAuth 2.0 Client ID → Web application</li>
                <li>Redirect URI: <code className="font-mono text-xs">{origin}/api/drive/callback</code></li>
                <li>Скопируйте Client ID и Secret → вставьте в .env.local</li>
              </ol>
            </div>
          </div>
        ) : connected ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="font-medium">Подключено</p>
                {driveEmail && <p className="text-sm text-muted-foreground">{driveEmail}</p>}
                {lastSyncAt && (
                  <p className="text-xs text-muted-foreground">
                    Последняя синхронизация: {new Date(lastSyncAt).toLocaleString("ru-RU", { timeZone: "Asia/Jerusalem" })}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={disconnect}
              disabled={disconnecting}
              className="flex items-center gap-1.5 text-sm text-destructive hover:bg-destructive/10 px-3 py-2 rounded-lg"
            >
              <Unlink className="h-4 w-4" /> Отключить
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                <HardDrive className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <p className="font-medium">Drive не подключён</p>
                <p className="text-sm text-muted-foreground">Нажмите кнопку для подключения через Google</p>
              </div>
            </div>
            <a
              href="/api/drive/auth"
              className="flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium"
            >
              <Link2 className="h-4 w-4" /> Подключить Drive
            </a>
          </div>
        )}
      </div>

      {/* File browser */}
      {connected && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Файлы в Drive</h2>
            <button
              onClick={() => setShowBrowser((v) => !v)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              {showBrowser ? "Свернуть" : "Показать файлы"}
            </button>
          </div>
          {showBrowser && <DriveFileBrowser />}
        </div>
      )}
    </div>
  )
}
