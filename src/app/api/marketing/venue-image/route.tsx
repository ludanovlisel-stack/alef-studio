import { ImageResponse } from "next/og"
import { NextRequest, NextResponse } from "next/server"
import { db } from "@/server/db"
import { marketingOwner } from "@/server/services/marketing"
import { isHebrewVenue } from "@/lib/marketing-venues"

// The ad picture for a venue: 1080×1080 PNG in the studio's colours, only the studio's own facts.
// Owner only. ?download=1 saves it as a file.

export const dynamic = "force-dynamic"

const fonts = new Map<string, ArrayBuffer>()

/** Manrope (the site's font, with Cyrillic) from Google Fonts, only the letters this picture needs */
async function manrope(weight: 500 | 800, text: string) {
  const key = `${weight}:${text}`
  if (fonts.has(key)) return fonts.get(key)!
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Manrope:wght@${weight}&text=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(8000) })).text()
  const src = /src: url\((.+?)\) format\('(opentype|truetype)'\)/.exec(css)?.[1]
  if (!src) throw new Error("font not found")
  const data = await (await fetch(src, { signal: AbortSignal.timeout(8000) })).arrayBuffer()
  if (fonts.size > 40) fonts.clear()
  fonts.set(key, data)
  return data
}

const RU = {
  top: "STUDIO LEX IVRIT",
  title: "Иврит онлайн",
  sub: "Индивидуальные уроки для взрослых и детей",
  chips: ["60 минут — 70 ₪", "Первый урок бесплатно", "Своя интерактивная платформа"],
}
const EN = {
  top: "STUDIO LEX IVRIT",
  title: "Online Hebrew",
  sub: "One-to-one lessons for adults and children",
  chips: ["60 minutes — 70 ₪", "First lesson free", "Our own interactive platform"],
}

export async function GET(req: NextRequest) {
  if (!(await marketingOwner())) return NextResponse.json({ error: "Нет доступа" }, { status: 403 })
  const id = req.nextUrl.searchParams.get("v")
  const v = id ? await db.promoVenue.findUnique({ where: { id }, select: { id: true, language: true, linksAllowed: true, utmKey: true } }) : null
  const english = !!v?.language && /англ|english/i.test(v.language) && !isHebrewVenue(v.language)
  const t = english ? EN : RU
  const footer = v?.linksAllowed === false ? "Studio Lex Ivrit" : "studiolexivrit.com"
  const all = [t.top, t.title, t.sub, ...t.chips, footer].join(" ")

  let fontList: Array<{ name: string; data: ArrayBuffer; weight: 500 | 800; style: "normal" }> = []
  try {
    fontList = [
      { name: "Manrope", data: await manrope(500, all), weight: 500, style: "normal" },
      { name: "Manrope", data: await manrope(800, all), weight: 800, style: "normal" },
    ]
  } catch (e) {
    console.error("[venue-image] font", e)
    return NextResponse.json({ error: "Не удалось загрузить шрифт для картинки. Попробуйте ещё раз." }, { status: 503 })
  }

  const img = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 90, background: "linear-gradient(150deg, #06272c 0%, #0b4a50 60%, #0f5a5c 100%)", color: "#f5e9d5", fontFamily: "Manrope" }}>
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 8, color: "#e5c38a", fontWeight: 800 }}>{t.top}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 128, fontWeight: 800, lineHeight: 1.05 }}>{t.title}</div>
          <div style={{ display: "flex", fontSize: 46, marginTop: 28, color: "#d8e7e3", fontWeight: 500, lineHeight: 1.25 }}>{t.sub}</div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 56, gap: 22 }}>
            {t.chips.map((c, i) => (
              <div key={c} style={{ display: "flex", alignSelf: "flex-start", fontSize: 44, fontWeight: 800, padding: "16px 34px", borderRadius: 999, background: i === 1 ? "#e5c38a" : "rgba(245,233,213,0.12)", color: i === 1 ? "#06272c" : "#f5e9d5", border: "2px solid rgba(229,195,138,0.55)" }}>
                {c}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: "#e5c38a" }}>{footer}</div>
      </div>
    ),
    { width: 1080, height: 1080, fonts: fontList },
  )
  const headers = new Headers(img.headers)
  headers.set("Cache-Control", "private, no-store")
  if (req.nextUrl.searchParams.get("download") === "1") {
    headers.set("Content-Disposition", `attachment; filename="studio-lex-ivrit-${v?.utmKey ?? "ad"}.png"`)
  }
  return new Response(img.body, { status: 200, headers })
}
