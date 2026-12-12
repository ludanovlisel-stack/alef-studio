"use client"

import { useMemo, useState, useTransition, type ReactNode } from "react"
import { toast } from "sonner"
import { Monitor, RotateCcw, Smartphone } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { FoxCompanion, foxReact } from "@/components/brand/FoxCompanion"
import {
  EMBER_ANGLE_LABEL, EMBER_GAZE, EMBER_MODE_LABEL, EMBER_PHONE_MODE_LABEL, EMBER_SECTION_DEFAULTS, EMBER_SECTIONS,
  type EmberAngle, type EmberAudience, type EmberGaze, type EmberMode, type EmberPhoneMode, type EmberSection, type EmberSectionId,
} from "@/lib/ember-settings"
import { resetEmberSettings, saveEmberSettings } from "@/server/actions/ember-settings"
import { EmberSlot } from "./EmberSlot"
import { LittleEmber } from "./LittleEmber"
import { CheerFox, CheerPhrase } from "./LessonCheer"
import {
  EMBER_EVENTS, EMBER_INTENSITY, EMBER_PROFILES, EMBER_REACTIONS,
  type EmberEvent, type EmberIntensity, type EmberProfileId, type EmberReaction,
} from "./profiles"

type Sections = Record<EmberSectionId, EmberSection>

/** The approved clips of little-ember.v2.glb (the same clips as v1) and where they are used (docs/little-ember-platform.md) */
const CLIPS: { name: string; label: string; use: string; ok: boolean }[] = [
  { name: "sitting_idle", label: "Сидит, моргает, дышит", use: "Основное состояние во всех разделах", ok: true },
  { name: "surprise", label: "Любопытный наклон головы", use: "Приветствие, нажатие, завершение урока, награда", ok: true },
  { name: "(слой) ушко", label: "Движение ушком", use: "Правильный и неправильный ответ", ok: true },
  { name: "(слой) взгляд", label: "Поворот головы за курсором", use: "Рядом с лисичкой; в уроке — только совсем близко", ok: true },
  { name: "wake_up / fall_asleep", label: "Просыпается / засыпает", use: "Выключено: сон отключён после согласования", ok: false },
  { name: "happy, jump, walk, run", label: "Радость, прыжок, шаг, бег", use: "Не используются: клипы начинаются стоя, перехода из позы «сидит» нет", ok: false },
]

const SAMPLE_SCORES = [
  { id: "all", label: "Всё верно", correct: 5, total: 5 },
  { id: "half", label: "Половина", correct: 3, total: 5 },
  { id: "low", label: "Мало верных", correct: 1, total: 5 },
] as const
type SampleId = (typeof SAMPLE_SCORES)[number]["id"]

/** Pick one of a few values: a row of pill buttons (radio group) */
function Choice<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "min-h-10 rounded-full border px-3.5 text-small transition-colors duration-200",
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
    <div className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-start">
      <div>
        <p className="text-small font-medium text-ink">{title}</p>
        {hint && <p className="text-label text-lx-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function Slider({ value, min, max, step, onChange, label, ends, unit = "%" }: {
  value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string; ends?: [string, string]; unit?: "%" | "px"
}) {
  return (
    <div className="max-w-80">
      <div className="flex items-center gap-3">
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))} className="h-10 w-full accent-[var(--lx-glow)]" />
        <span className="w-14 shrink-0 text-small tabular-nums text-ink">{unit === "%" ? `${value}%` : value > 0 ? `+${value}` : value}</span>
      </div>
      {ends && <div className="flex justify-between pe-16 text-label text-lx-muted"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="space-y-4 border-t border-lx-cream/10 pt-4">
      <p aria-hidden="true" className="text-label font-semibold uppercase tracking-[0.2em] text-lx-sand">{title}</p>
      {children}
    </div>
  )
}

/**
 * «Управление Little Ember»: for each place the fox appears in the teacher sets how she shows on computers and on
 * phones, her look (books, angle, gaze, light), size and place, and her behaviour apart for adults and children,
 * and sees it before saving. Saved on the server for every student. `demo`: the closed test stand, nothing is saved.
 */
export function EmberControlPanel({ initial, demo = false }: { initial: Sections; demo?: boolean }) {
  const [saved, setSaved] = useState<Sections>(initial)
  const [draft, setDraft] = useState<Sections>(initial)
  const [active, setActive] = useState<EmberSectionId>("adult-dashboard")
  const [device, setDevice] = useState<"desktop" | "phone">("desktop")
  const [audience, setAudience] = useState<EmberAudience>("adult")
  const [sample, setSample] = useState<SampleId>("all")
  const [pending, start] = useTransition()

  const s = draft[active]
  const meta = EMBER_SECTIONS.find((x) => x.id === active)!
  const profile = EMBER_PROFILES[s.profile]
  const beh = s[audience]
  const reactions = beh.reactions ?? profile.reactions
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved])
  const isHome = active === "homepage"
  const phone = device === "phone"
  const score = SAMPLE_SCORES.find((x) => x.id === sample)!

  const set = (patch: Partial<EmberSection>) => setDraft((d) => ({ ...d, [active]: { ...d[active], ...patch } }))
  const setBeh = (patch: Partial<EmberSection["adult"]>) =>
    setDraft((d) => ({ ...d, [active]: { ...d[active], [audience]: { ...d[active][audience], ...patch } } }))
  const toggleReaction = (ev: EmberEvent, r: EmberReaction) => {
    const list = reactions[ev]
    const next = list.includes(r) ? list.filter((x) => x !== r) : [...list, r]
    setBeh({ reactions: { ...reactions, [ev]: next } })
  }

  function save() {
    if (demo) { setSaved(draft); toast.success("Стенд: настройки приняты (на тестовом стенде ничего не сохраняется)"); return }
    start(async () => {
      const r = await saveEmberSettings({ sections: draft })
      if (r.success) { setSaved(draft); toast.success("Настройки лисички сохранены — ученики увидят их на следующей странице") }
      else toast.error(r.error)
    })
  }
  function resetAll() {
    if (!window.confirm("Вернуть утверждённые настройки лисички во всех разделах?")) return
    if (demo) { setDraft(EMBER_SECTION_DEFAULTS); setSaved(EMBER_SECTION_DEFAULTS); return }
    start(async () => {
      const r = await resetEmberSettings()
      if (r.success) { setDraft(EMBER_SECTION_DEFAULTS); setSaved(EMBER_SECTION_DEFAULTS); toast.success("Утверждённые настройки возвращены") }
      else toast.error(r.error)
    })
  }

  return (
    // Laid out by the width of its own place (the teacher's cabinet keeps a narrow column beside the student list)
    <div className="@container">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 @5xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-5">
        <div role="tablist" aria-label="Разделы сайта" className="flex flex-wrap gap-2">
          {EMBER_SECTIONS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={active === x.id}
              onClick={() => setActive(x.id)}
              className={cn(
                "min-h-11 rounded-card border px-4 py-1.5 text-start text-small transition-colors duration-200",
                active === x.id ? "border-lx-glow/50 bg-lx-panel text-ink" : "border-lx-cream/12 text-ink-2 hover:border-lx-glow/30",
              )}
            >
              <span className="block font-medium">{x.label}</span>
              <span className="block text-label text-lx-muted">{EMBER_MODE_LABEL[draft[x.id].mode]}</span>
            </button>
          ))}
        </div>

        <section className="space-y-4 rounded-panel border border-lx-cream/12 bg-lx-panel/60 p-5" aria-label={meta.label}>
          <div>
            <h2 className="text-h3 text-ink">{meta.label}</h2>
            <p className="text-small text-lx-muted">{meta.where}</p>
          </div>

          <Group title="Показ">
            <Row title="На компьютере" hint="Рисованная — прежняя 2D-лисичка">
              <Choice<EmberMode> label="На компьютере" value={s.mode} onChange={(mode) => set({ mode })}
                options={meta.modes.map((m) => ({ id: m, label: EMBER_MODE_LABEL[m] }))} />
            </Row>
            {!isHome && (meta.phone ? (
              <Row title="На телефоне" hint="Снимок — та же объёмная лисичка, лёгкой картинкой">
                <Choice<EmberPhoneMode> label="На телефоне" value={s.phoneMode} onChange={(phoneMode) => set({ phoneMode })}
                  options={(["still", "2d", "off"] as EmberPhoneMode[]).map((m) => ({ id: m, label: EMBER_PHONE_MODE_LABEL[m] }))} />
              </Row>
            ) : (
              <p className="text-label text-lx-muted">На телефоне в этом разделе лисичка не показывается: экран отдан учебному материалу.</p>
            ))}
          </Group>

          {isHome ? (
            <p className="rounded-card border border-lx-glow/20 bg-lx-glow/8 p-3 text-small text-ink-2">
              Главная страница — утверждённая композиция: размер, свет, положение и поведение здесь не меняются.
            </p>
          ) : (
            <>
              <Group title="Вид">
                <Switch checked={s.books} onCheckedChange={(books) => set({ books })}>
                  <span className="text-small text-ink">Книги под лисичкой
                    <span className="block text-label text-lx-muted">Без книг она сидит прямо на странице, с мягкой тенью</span>
                  </span>
                </Switch>
                <Row title="Ракурс">
                  <Choice<EmberAngle> label="Ракурс" value={s.angle} onChange={(angle) => set({ angle })}
                    options={(Object.keys(EMBER_ANGLE_LABEL) as EmberAngle[]).map((id) => ({ id, label: EMBER_ANGLE_LABEL[id] }))} />
                </Row>
                <Row title="Взгляд" hint="Куда она смотрит, пока курсор не рядом">
                  <Choice<EmberGaze> label="Взгляд" value={s.gaze} onChange={(gaze) => set({ gaze })}
                    options={(Object.keys(EMBER_GAZE) as EmberGaze[]).map((id) => ({ id, label: EMBER_GAZE[id].label }))} />
                </Row>
                <Row title="Тёплое свечение">
                  <Slider label="Тёплое свечение" value={s.glow} min={0} max={100} step={10} onChange={(glow) => set({ glow })} ends={["нет", "ярко"]} />
                </Row>
              </Group>

              <Group title="Размер и место">
                <Row title="Размер на компьютере" hint={`${Math.round((profile.width.wide * s.scale) / 100)} px`}>
                  <Slider label="Размер на компьютере" value={s.scale} min={60} max={150} step={5} onChange={(scale) => set({ scale })} />
                </Row>
                {meta.phone && (
                  <Row title="Размер на телефоне" hint={`${Math.round(((profile.width.phone || profile.width.wide * 0.7) * s.phoneScale) / 100)} px`}>
                    <Slider label="Размер на телефоне" value={s.phoneScale} min={60} max={150} step={5} onChange={(phoneScale) => set({ phoneScale })} />
                  </Row>
                )}
                <Row title="По горизонтали">
                  <Choice<EmberSection["align"]> label="По горизонтали" value={s.align} onChange={(align) => set({ align })}
                    options={[{ id: "start", label: "Ближе к началу" }, { id: "center", label: "По центру" }, { id: "end", label: "Ближе к краю" }]} />
                </Row>
                <Row title="По вертикали">
                  <Slider label="По вертикали" value={s.lift} min={-60} max={60} step={5} onChange={(lift) => set({ lift })} ends={["ниже", "выше"]} unit="px" />
                </Row>
              </Group>

              <Group title="Поведение">
                <Choice<EmberAudience> label="Для кого" value={audience} onChange={setAudience}
                  options={[{ id: "adult", label: "Для взрослых учеников" }, { id: "child", label: "Для детей" }]} />
                <Row title="Профиль" hint={profile.purpose}>
                  <Choice<EmberProfileId> label="Профиль" value={s.profile}
                    onChange={(p) => set({ profile: p, adult: { intensity: EMBER_PROFILES[p].intensity, reactions: null }, child: { intensity: "lively", reactions: null } })}
                    options={(["welcome", "adult-dashboard", "lesson", "celebration", "compact"] as EmberProfileId[]).map((id) => ({ id, label: EMBER_PROFILES[id].label }))} />
                </Row>
                <Row title="Активность" hint="Как часто она сама наклоняет голову и насколько следит за курсором">
                  <Choice<EmberIntensity> label="Активность" value={beh.intensity} onChange={(intensity) => setBeh({ intensity })}
                    options={(Object.keys(EMBER_INTENSITY) as EmberIntensity[]).map((id) => ({ id, label: EMBER_INTENSITY[id].label }))} />
                </Row>
                <div>
                  <p className="mb-2 text-small font-medium text-ink">Реакции на события · {audience === "adult" ? "взрослые" : "дети"}</p>
                  <div className="relative overflow-x-auto rounded-card border border-lx-cream/10">
                    <table className="w-full min-w-[32rem] text-small">
                      <thead>
                        <tr className="text-label text-lx-muted">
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
                    На неправильный ответ лисичка только спокойно двигает ушком, без огорчения. Реакции не меняют оценки и результаты.
                  </p>
                </div>
              </Group>

              {meta.phrases && (
                <Group title="Поддерживающие фразы">
                  <Switch checked={s.phrases} onCheckedChange={(phrases) => set({ phrases })}>
                    <span className="text-small text-ink">Фраза на иврите с переводом
                      <span className="block text-label text-lx-muted">Подбирается по настоящему результату: похвала — только за высокий, иначе — поддержка</span>
                    </span>
                  </Switch>
                </Group>
              )}
            </>
          )}

          <div className="border-t border-lx-cream/10 pt-4">
            <Button variant="outline" size="sm" onClick={() => setDraft((d) => ({ ...d, [active]: EMBER_SECTION_DEFAULTS[active] }))}>
              Этот раздел — как утверждено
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
      <aside className="min-w-0 space-y-3 @5xl:sticky @5xl:top-6 @5xl:self-start" aria-label="Предпросмотр">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-small font-medium text-ink">Предпросмотр {changed && <span className="text-lx-glow">· не сохранено</span>}</p>
          <div className="flex gap-1.5">
            <button type="button" aria-pressed={!phone} onClick={() => setDevice("desktop")} aria-label="Как на компьютере"
              className={cn("grid size-11 place-items-center rounded-full border", !phone ? "border-lx-glow/50 bg-lx-glow/15" : "border-lx-cream/16")}>
              <Monitor className="size-4" />
            </button>
            <button type="button" aria-pressed={phone} onClick={() => setDevice("phone")} aria-label="Как на телефоне"
              className={cn("grid size-11 place-items-center rounded-full border", phone ? "border-lx-glow/50 bg-lx-glow/15" : "border-lx-cream/16")}>
              <Smartphone className="size-4" />
            </button>
          </div>
        </div>
        {!isHome && (
          <Choice<EmberAudience> label="Чьими глазами" value={audience} onChange={setAudience}
            options={[{ id: "adult", label: "Взрослый ученик" }, { id: "child", label: "Ребёнок" }]} />
        )}
        {active === "lesson-complete" && (
          <Choice<SampleId> label="Результат для примера" value={sample} onChange={setSample}
            options={SAMPLE_SCORES.map((x) => ({ id: x.id, label: x.label }))} />
        )}
        <div
          className={cn(
            "relative mx-auto flex min-h-[22rem] flex-col items-center justify-end overflow-hidden rounded-panel border border-lx-cream/12 p-4",
            "bg-[radial-gradient(ellipse_at_50%_85%,rgba(229,180,110,0.16),transparent_60%),linear-gradient(#0d3538,#0a2a2d)]",
            phone ? "w-[375px] max-w-full" : "w-full",
          )}
        >
          {isHome ? (
            <LittleEmber key={`home-${phone}`} width={phone ? 300 : 360} aspect={1.12} phone={phone} force={s.mode === "2d" ? "2d" : undefined}
              fallback={<FoxCompanion width={phone ? 260 : 320} />} />
          ) : active === "lesson-complete" ? (
            <div className="flex flex-col items-center py-4 text-center">
              <CheerFox key={`done-${audience}-${phone}`} audience={audience} settings={s} phone={phone} />
              <p className="text-h3 text-lx-text">Урок завершён</p>
              <p className="text-small text-lx-muted">Упражнения: {score.correct} из {score.total} правильно</p>
              <CheerPhrase correct={score.correct} total={score.total} settings={s} />
            </div>
          ) : phone && !meta.phone ? (
            <p className="m-auto text-small text-lx-muted">На телефоне здесь лисичка не показывается</p>
          ) : !phone && s.mode === "off" ? (
            <p className="m-auto text-small text-lx-muted">В этом разделе лисичка не показывается</p>
          ) : (
            <EmberSlot key={`${active}-${audience}-${phone}`} section={active} settings={s} phone={phone}
              audience={audience} fallback={<FoxCompanion width={phone ? 200 : 260} />} label="Предпросмотр лисички" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!changed} loading={pending}>Сохранить</Button>
          <Button variant="outline" onClick={() => setDraft(saved)} disabled={!changed || pending}>Отменить изменения</Button>
          <Button variant="ghost" onClick={resetAll} disabled={pending}>
            <RotateCcw /> Всё как утверждено
          </Button>
        </div>
        <p className="text-label text-lx-muted">
          {demo
            ? "Тестовый стенд: изменения видны только здесь и никуда не сохраняются."
            : "Настройки хранятся на сервере: они сохраняются после перезагрузки и применяются в кабинетах всех учеников."}
        </p>
      </aside>
    </div>
    </div>
  )
}
