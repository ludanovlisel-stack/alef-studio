"use client"

import { useMemo, useState, useTransition, type ReactNode } from "react"
import { toast } from "sonner"
import { Monitor, RotateCcw, Smartphone } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { FoxCompanion, foxReact } from "@/components/brand/FoxCompanion"
import {
  EMBER_MODE_LABEL, EMBER_SECTION_DEFAULTS, EMBER_SECTIONS,
  type EmberMode, type EmberSection, type EmberSectionId,
} from "@/lib/ember-settings"
import { resetEmberSettings, saveEmberSettings } from "@/server/actions/ember-settings"
import { EmberSlot } from "./EmberSlot"
import { LittleEmber } from "./LittleEmber"
import {
  EMBER_EVENTS, EMBER_INTENSITY, EMBER_PROFILES, EMBER_REACTIONS,
  type EmberEvent, type EmberIntensity, type EmberProfileId, type EmberReaction,
} from "./profiles"

type Sections = Record<EmberSectionId, EmberSection>

/** The approved clips of little-ember.v1.glb and where they are used (docs/little-ember-platform.md) */
const CLIPS: { name: string; label: string; use: string; ok: boolean }[] = [
  { name: "sitting_idle", label: "Сидит на книгах, моргает, дышит", use: "Основное состояние во всех разделах", ok: true },
  { name: "surprise", label: "Любопытный наклон головы", use: "Приветствие, нажатие, завершение урока, награда", ok: true },
  { name: "(слой) ушко", label: "Движение ушком", use: "Правильный и неправильный ответ", ok: true },
  { name: "(слой) взгляд", label: "Поворот головы за курсором", use: "Рядом с лисичкой; в уроке — только совсем близко", ok: true },
  { name: "wake_up / fall_asleep", label: "Просыпается / засыпает", use: "Выключено: сон отключён после согласования", ok: false },
  { name: "happy, jump, walk, run", label: "Радость, прыжок, шаг, бег", use: "Не используются: клипы начинаются стоя, перехода из позы «сидит на книгах» нет", ok: false },
]

/** Pick one of a few values: a row of pill buttons (radio group) */
function Choice<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn(
            "min-h-10 rounded-full border px-3.5 text-small transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40",
            value === o.id ? "border-lx-glow/50 bg-lx-glow/18 text-ink" : "border-lx-cream/16 text-ink-2 hover:border-lx-glow/35 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[11rem_1fr] sm:items-start">
      <div>
        <p className="text-small font-medium text-ink">{title}</p>
        {hint && <p className="text-label text-lx-muted">{hint}</p>}
      </div>
      <div>{children}</div>
    </div>
  )
}

/**
 * «Управление Little Ember»: the teacher sets, for each place the fox appears in, whether she is 3D, drawn or hidden,
 * her profile, how lively she is, her size and place and her answers to site events, and sees it before saving.
 * `demo`: the closed test stand, where nothing is saved.
 */
export function EmberControlPanel({ initial, demo = false }: { initial: Sections; demo?: boolean }) {
  const [saved, setSaved] = useState<Sections>(initial)
  const [draft, setDraft] = useState<Sections>(initial)
  const [active, setActive] = useState<EmberSectionId>("adult-dashboard")
  const [device, setDevice] = useState<"desktop" | "phone">("desktop")
  const [viewer, setViewer] = useState<"adult" | "child">("adult")
  const [pending, start] = useTransition()

  const s = draft[active]
  const meta = EMBER_SECTIONS.find((x) => x.id === active)!
  const profile = EMBER_PROFILES[s.profile]
  const reactions = s.reactions ?? profile.reactions
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved])
  const isHome = active === "homepage"

  const set = (patch: Partial<EmberSection>) => setDraft((d) => ({ ...d, [active]: { ...d[active], ...patch } }))
  const toggleReaction = (ev: EmberEvent, r: EmberReaction) => {
    const list = reactions[ev]
    const next = list.includes(r) ? list.filter((x) => x !== r) : [...list, r]
    set({ reactions: { ...reactions, [ev]: next } })
  }

  function save() {
    if (demo) { setSaved(draft); toast.success("Стенд: настройки приняты (на тестовом стенде ничего не сохраняется)"); return }
    start(async () => {
      const r = await saveEmberSettings({ sections: draft })
      if (r.success) { setSaved(draft); toast.success("Настройки лисички сохранены") }
      else toast.error(r.error)
    })
  }
  function resetAll() {
    if (!window.confirm("Вернуть настройки лисички по умолчанию во всех разделах?")) return
    if (demo) { setDraft(EMBER_SECTION_DEFAULTS); setSaved(EMBER_SECTION_DEFAULTS); return }
    start(async () => {
      const r = await resetEmberSettings()
      if (r.success) { setDraft(EMBER_SECTION_DEFAULTS); setSaved(EMBER_SECTION_DEFAULTS); toast.success("Настройки по умолчанию возвращены") }
      else toast.error(r.error)
    })
  }

  // The preview: the section as the student would see it, or the child's profile («глазами ребёнка»)
  const previewSettings: EmberSection = viewer === "child" && !isHome
    ? { ...s, profile: "child-dashboard", intensity: EMBER_PROFILES["child-dashboard"].intensity, reactions: null }
    : s
  const phone = device === "phone"

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="space-y-5">
        {/* Sections */}
        <div role="tablist" aria-label="Разделы сайта" className="flex flex-wrap gap-2">
          {EMBER_SECTIONS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={active === x.id}
              onClick={() => setActive(x.id)}
              className={cn(
                "min-h-11 rounded-card border px-4 text-start text-small transition-colors duration-200",
                active === x.id ? "border-lx-glow/50 bg-lx-panel text-ink" : "border-lx-cream/12 text-ink-2 hover:border-lx-glow/30",
              )}
            >
              <span className="block font-medium">{x.label}</span>
              <span className="block text-label text-lx-muted">{EMBER_MODE_LABEL[draft[x.id].mode]}</span>
            </button>
          ))}
        </div>

        <section className="space-y-5 rounded-panel border border-lx-cream/12 bg-lx-panel/60 p-5" aria-label={meta.label}>
          <div>
            <h2 className="text-h3 text-ink">{meta.label}</h2>
            <p className="text-small text-lx-muted">{meta.where}</p>
          </div>

          <Row title="Показ" hint="Рисованная лисичка — прежняя 2D-версия">
            <Choice label="Показ" value={s.mode} onChange={(mode: EmberMode) => set({ mode })}
              options={meta.modes.map((m) => ({ id: m, label: EMBER_MODE_LABEL[m] }))} />
          </Row>

          {isHome ? (
            <p className="rounded-card border border-lx-glow/20 bg-lx-glow/8 p-3 text-small text-ink-2">
              Главная страница — утверждённая композиция (ember/polish-1): размер, свет, положение и поведение здесь не меняются.
            </p>
          ) : (
            <>
              <Row title="Профиль поведения" hint={profile.purpose}>
                <Choice<EmberProfileId> label="Профиль" value={s.profile} onChange={(p) => set({ profile: p, intensity: EMBER_PROFILES[p].intensity, reactions: null })}
                  options={(["welcome", "adult-dashboard", "lesson", "compact", "celebration"] as EmberProfileId[]).map((id) => ({ id, label: EMBER_PROFILES[id].label }))} />
              </Row>
              <Row title="Активность" hint="Как часто она сама наклоняет голову и насколько следит за курсором">
                <Choice<EmberIntensity> label="Активность" value={s.intensity} onChange={(intensity) => set({ intensity })}
                  options={(Object.keys(EMBER_INTENSITY) as EmberIntensity[]).map((id) => ({ id, label: EMBER_INTENSITY[id].label }))} />
              </Row>
              <Row title="Размер" hint={`${Math.round((profile.width.wide * s.scale) / 100)} px на компьютере`}>
                <div className="flex items-center gap-3">
                  <input type="range" min={70} max={130} step={5} value={s.scale} aria-label="Размер, %"
                    onChange={(e) => set({ scale: Number(e.target.value) })} className="w-full max-w-72 accent-[var(--lx-glow)]" />
                  <span className="w-12 text-small tabular-nums text-ink">{s.scale}%</span>
                </div>
              </Row>
              <Row title="Положение" hint="В пределах её места на странице">
                <Choice label="Положение" value={s.align} onChange={(align) => set({ align })}
                  options={[{ id: "start", label: "Ближе к началу" }, { id: "center", label: "По центру" }, { id: "end", label: "Ближе к краю" }]} />
              </Row>
              <div>
                <p className="mb-2 text-small font-medium text-ink">Реакции на события</p>
                <div className="relative overflow-x-auto rounded-card border border-lx-cream/10">
                  <table className="w-full min-w-[32rem] text-small">
                    <thead>
                      <tr className="text-start text-label text-lx-muted">
                        <th className="p-2 text-start font-normal">Событие</th>
                        {EMBER_REACTIONS.map((r) => <th key={r.id} className="p-2 font-normal">{r.label}</th>)}
                        <th className="p-2 font-normal"><span className="sr-only">Проверить</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {EMBER_EVENTS.map((ev) => (
                        <tr key={ev.id} className="border-t border-lx-cream/8">
                          <td className="p-2 text-ink-2">{ev.label}</td>
                          {EMBER_REACTIONS.map((r) => (
                            <td key={r.id} className="p-2 text-center">
                              <input type="checkbox" className="size-5 accent-[var(--lx-glow)]"
                                aria-label={`${ev.label}: ${r.label}`}
                                checked={reactions[ev.id].includes(r.id)} onChange={() => toggleReaction(ev.id, r.id)} />
                            </td>
                          ))}
                          <td className="p-2 text-end">
                            <button type="button" onClick={() => foxReact(ev.id === "greet" ? "awake" : ev.id)}
                              className="min-h-9 rounded-full border border-lx-cream/16 px-3 text-label text-ink-2 hover:border-lx-glow/40 hover:text-ink">
                              Проверить
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-label text-lx-muted">
                  На неправильный ответ лисичка только спокойно двигает ушком: без огорчения. Реакции не меняют оценки и результаты.
                </p>
              </div>
            </>
          )}

          <div className="flex flex-wrap gap-2 border-t border-lx-cream/10 pt-4">
            <Button variant="outline" size="sm" onClick={() => setDraft((d) => ({ ...d, [active]: EMBER_SECTION_DEFAULTS[active] }))}>
              Этот раздел — по умолчанию
            </Button>
          </div>
        </section>

        <details className="rounded-panel border border-lx-cream/12 p-4">
          <summary className="cursor-pointer text-small font-medium text-ink">Анимации лисички</summary>
          <ul className="mt-3 space-y-2">
            {CLIPS.map((c) => (
              <li key={c.name} className="flex gap-3 text-small">
                <span aria-hidden="true" className={cn("mt-1.5 size-2 shrink-0 rounded-full", c.ok ? "bg-success" : "bg-lx-muted/50")} />
                <span>
                  <span className="text-ink">{c.label}</span> <span className="text-label text-lx-muted">({c.name})</span>
                  <span className="block text-label text-lx-muted">{c.use}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      {/* Preview */}
      <aside className="space-y-3 xl:sticky xl:top-6 xl:self-start" aria-label="Предпросмотр">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-small font-medium text-ink">Предпросмотр {changed && <span className="text-lx-glow">· не сохранено</span>}</p>
          <div className="flex gap-1.5">
            <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} aria-label="Как на компьютере"
              className={cn("grid size-10 place-items-center rounded-full border", device === "desktop" ? "border-lx-glow/50 bg-lx-glow/15" : "border-lx-cream/16")}>
              <Monitor className="size-4" />
            </button>
            <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")} aria-label="Как на телефоне"
              className={cn("grid size-10 place-items-center rounded-full border", device === "phone" ? "border-lx-glow/50 bg-lx-glow/15" : "border-lx-cream/16")}>
              <Smartphone className="size-4" />
            </button>
          </div>
        </div>
        {!isHome && (
          <Choice label="Чьими глазами" value={viewer} onChange={setViewer}
            options={[{ id: "adult", label: "Взрослый ученик" }, { id: "child", label: "Ребёнок" }]} />
        )}
        <div
          className={cn(
            "relative mx-auto flex min-h-[22rem] items-end justify-center overflow-hidden rounded-panel border border-lx-cream/12 p-4",
            viewer === "child" && !isHome ? "bg-[radial-gradient(ellipse_at_50%_80%,rgba(229,180,110,0.22),transparent_60%),linear-gradient(#0f3f45,#0b2f33)]" : "bg-[radial-gradient(ellipse_at_50%_85%,rgba(229,180,110,0.16),transparent_60%),linear-gradient(#0d3538,#0a2a2d)]",
            phone ? "w-[375px] max-w-full" : "w-full",
          )}
        >
          {s.mode === "off" ? (
            <p className="m-auto text-small text-lx-muted">В этом разделе лисичка не показывается</p>
          ) : isHome ? (
            <LittleEmber key={`home-${phone}`} width={phone ? 300 : 360} aspect={1.12} phone={phone} force={s.mode === "2d" ? "2d" : undefined}
              fallback={<FoxCompanion width={phone ? 260 : 320} />} />
          ) : (
            <EmberSlot key={`${active}-${viewer}`} section={active as Exclude<EmberSectionId, "homepage">} settings={previewSettings} phone={phone}
              fallback={<FoxCompanion width={phone ? 200 : 260} />} label="Предпросмотр лисички" />
          )}
        </div>
        {phone && !isHome && EMBER_PROFILES[previewSettings.profile].width.phone === 0 && s.mode !== "off" && (
          <p className="text-label text-lx-muted">На телефоне в этом разделе остаётся рисованная лисичка (или её нет, как и раньше): место занято уроком.</p>
        )}
        {viewer === "child" && !isHome && (
          <p className="text-label text-lx-muted">
            Детский профиль: живее и радостнее. В детском кабинете пока остаётся рисованная лисичка с прыжками между островами — объёмной нужны утверждённые клипы прыжка.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!changed} loading={pending}>Сохранить</Button>
          <Button variant="outline" onClick={() => setDraft(saved)} disabled={!changed || pending}>Отменить изменения</Button>
          <Button variant="ghost" onClick={resetAll} disabled={pending}>
            <RotateCcw className="size-4" /> Всё по умолчанию
          </Button>
        </div>
        {demo && <p className="text-label text-lx-muted">Тестовый стенд: изменения видны только здесь и никуда не сохраняются.</p>}
      </aside>
    </div>
  )
}
