/**
 * Shown at once when a page of a cabinet is opened, while the server is still putting it together:
 * soft glass blocks in the shape of a page, gently breathing, so a click always answers right away.
 */
export function PageLoading() {
  const block = "lx-glass lx-rim motion-safe:animate-pulse"
  return (
    <div className="space-y-4 pb-2" role="status" aria-live="polite">
      <span className="sr-only">Загружаем страницу…</span>
      <div className="px-1">
        <div className="h-11 w-[min(420px,70%)] rounded-full bg-[rgba(246,230,204,0.1)] motion-safe:animate-pulse" />
        <div className="mt-3 h-4 w-[min(300px,50%)] rounded-full bg-[rgba(246,230,204,0.07)] motion-safe:animate-pulse" />
      </div>
      <div className={`${block} h-44`} />
      <div className="grid grid-cols-2 gap-4">
        <div className={`${block} h-28`} />
        <div className={`${block} h-28`} />
      </div>
      <div className={`${block} h-64`} />
    </div>
  )
}
