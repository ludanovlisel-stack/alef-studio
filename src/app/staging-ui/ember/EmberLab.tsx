"use client"

import { useCallback, useEffect, useState } from "react"
import { LittleEmber } from "@/components/ember/LittleEmber"
import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { EMBER_BOX_ASPECT, EMBER_CLIPS, EMBER_STAGE, EMBER_VARIANTS, applyEmberVariant, pickEmberVariant, type EmberClipName, type EmberVariant } from "@/components/ember/config"
import type { EmberStage, EmberStats } from "@/components/ember/engine"

const CLIP_LABEL: Record<EmberClipName, string> = {
  sleep: "Сон (петля из начала пробуждения)", wake_up: "Пробуждение", sitting_idle: "Сидит (покой)", fall_asleep: "Засыпание",
  surprise: "Удивление", happy: "Радость (стоя)", jump: "Прыжок (стоя)", walk: "Ходьба (стоя)", run: "Бег (стоя)",
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-2 text-small">
      <span className="text-lx-muted">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="accent-[var(--lx-sand)]" />
      <span className="text-end tabular-nums">{value}</span>
    </label>
  )
}

export function EmberLab() {
  const [stage, setStage] = useState<EmberStage | null>(null)
  const [stats, setStats] = useState<EmberStats | null>(null)
  const [force, setForce] = useState<"2d" | "3d">("3d")
  const [phone, setPhone] = useState(false)
  const [clip, setClip] = useState<EmberClipName>("sleep")
  const [loop, setLoop] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  const [look, setLook] = useState(true)
  const [bow, setBow] = useState(false)
  const [variant, setVariant] = useState<EmberVariant>(() => { const v = pickEmberVariant(); applyEmberVariant(v); return v })
  const [cam, setCam] = useState({ az: EMBER_STAGE.azimuthDeg, el: EMBER_STAGE.elevationDeg, fov: EMBER_STAGE.fov, margin: EMBER_STAGE.margin, yaw: EMBER_STAGE.modelYawDeg })
  const [light, setLight] = useState({ key: EMBER_STAGE.key.intensity, rim: EMBER_STAGE.rim.intensity, hemi: EMBER_STAGE.hemi.intensity, emerald: EMBER_STAGE.emerald.intensity, env: EMBER_STAGE.envIntensity, exposure: EMBER_STAGE.exposure })
  const [modelUrl] = useState(() => (typeof window === "undefined" ? undefined : new URLSearchParams(window.location.search).get("model") ?? undefined))

  const onStage = useCallback((s: EmberStage | null) => setStage(s), [])

  useEffect(() => {
    if (!stage) return
    const id = window.setInterval(() => setStats(stage.getStats()), 250)
    return () => window.clearInterval(id)
  }, [stage])

  // Camera and model turn
  useEffect(() => {
    if (!stage) return
    stage.setView(cam)
  }, [stage, cam])

  // Light
  useEffect(() => {
    if (!stage) return
    stage.setLight(light)
  }, [stage, light])

  useEffect(() => { stage?.setPlayback({ speed, paused, look, bow: bow ? "keep" : "rise" }) }, [stage, speed, paused, look, bow])

  const chooseVariant = (v: EmberVariant) => {
    applyEmberVariant(v)
    setVariant(v)
    setCam({ az: EMBER_STAGE.azimuthDeg, el: EMBER_STAGE.elevationDeg, fov: EMBER_STAGE.fov, margin: 1, yaw: 0 })
  }

  const width = phone ? 320 : 640
  const aspect = phone ? EMBER_BOX_ASPECT.phone : EMBER_BOX_ASPECT.wide
  const pct = stats && stats.clipDuration ? Math.min(100, (stats.clipTime / stats.clipDuration) * 100) : 0

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
      <header>
        <p className="text-label font-semibold uppercase tracking-[0.3em] text-lx-sand">Закрытый стенд · только тестовая версия</p>
        <h1 className="mt-2 text-h2 leading-tight text-lx-text sm:text-h1">Little Ember</h1>
        <p className="mt-2 text-body text-lx-muted">Наведите курсор и нажмите на лисичку. Ниже — анимации, камера и свет.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="lx-glass lx-rim flex min-h-[480px] items-end justify-center overflow-hidden p-6">
          <LittleEmber key={`${force}-${phone}-${variant}`} variant={variant} width={width} aspect={aspect} phone={phone} force={force} onStage={onStage} modelUrl={modelUrl}
            fallback={<FoxCompanion width={width} label="Лиса — хранительница книг" />} />
        </section>

        <aside className="space-y-5 text-small">
          <div className="lx-glass lx-rim space-y-1 p-4 tabular-nums">
            <p><b>Состояние:</b> {stats?.state ?? "—"}</p>
            <p><b>Клип:</b> {stats?.clip || "—"} · {stats ? `${stats.clipTime.toFixed(2)} / ${stats.clipDuration.toFixed(2)} с` : ""}</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-lx-cream/10"><div className="h-full bg-lx-sand" style={{ width: `${pct}%` }} /></div>
            <p><b>FPS:</b> {stats?.fps ?? "—"} · <b>DPR:</b> {stats?.dpr ?? "—"}</p>
            <p><b>Треугольников:</b> {stats?.triangles.toLocaleString("ru") ?? "—"}</p>
            <p><b>Файл:</b> {stats ? `${(stats.bytes / 1e6).toFixed(1)} МБ` : "—"} · <b>загрузка:</b> {stats ? `${(stats.loadMs / 1000).toFixed(1)} с` : "—"}</p>
          </div>

          <div className="lx-glass lx-rim space-y-3 p-4">
            <p className="font-semibold">Поведение (как на сайте)</p>
            <div className="flex flex-wrap gap-2">
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => stage?.interact()}>Нажать на лисичку</button>
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => stage?.go("fallingAsleep")}>Уснуть</button>
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => stage?.go("waking")}>Проснуться</button>
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => stage?.go("curious")}>Удивиться</button>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={look} onChange={(e) => setLook(e.target.checked)} /> Следить за курсором (когда не спит)</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={bow} onChange={(e) => setBow(e.target.checked)} /> Пробуждение с «поклоном», как утверждено (грудь уходит в книгу)</label>
          </div>

          <div className="lx-glass lx-rim space-y-3 p-4">
            <p className="font-semibold">Любая анимация</p>
            <select value={clip} onChange={(e) => setClip(e.target.value as EmberClipName)} className="w-full rounded-chip border border-lx-cream/20 bg-lx-deep/60 px-3 py-2">
              {(["sleep", ...Object.keys(EMBER_CLIPS)] as EmberClipName[]).map((c) => <option key={c} value={c}>{CLIP_LABEL[c]}</option>)}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              <button className="lx-btn-sand ds-press rounded-full px-4 py-1.5" onClick={() => stage?.debugPlay(clip, loop)}>Запустить</button>
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => setPaused((p) => !p)}>{paused ? "Продолжить" : "Пауза"}</button>
              <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => stage?.debugPlay(stats?.clip as EmberClipName || clip, loop)}>Сначала</button>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> По кругу</label>
            </div>
            <Slider label="Скорость" min={0.1} max={2} step={0.05} value={speed} onChange={setSpeed} />
            <p className="text-label text-lx-muted">«Стоя» — клипы начинаются из стойки: из сидячей позы они включатся рывком, переходных клипов «встать/сесть» пока нет.</p>
          </div>

          <div className="lx-glass lx-rim space-y-2 p-4">
            <p className="font-semibold">Камера и лисичка</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Вариант композиции">
              {(Object.keys(EMBER_VARIANTS) as EmberVariant[]).map((v) => (
                <button key={v} type="button" aria-pressed={variant === v} onClick={() => chooseVariant(v)}
                  className={"ds-press rounded-full px-3 py-1.5 " + (variant === v ? "lx-btn-primary" : "lx-btn-ghost")}>{EMBER_VARIANTS[v].label}</button>
              ))}
            </div>
            <Slider label="Ракурс (°)" min={-60} max={60} step={1} value={cam.az} onChange={(v) => setCam({ ...cam, az: v })} />
            <Slider label="Высота (°)" min={-5} max={40} step={1} value={cam.el} onChange={(v) => setCam({ ...cam, el: v })} />
            <Slider label="Угол обзора" min={15} max={45} step={1} value={cam.fov} onChange={(v) => setCam({ ...cam, fov: v })} />
            <Slider label="Отступ (масштаб)" min={0.8} max={1.6} step={0.02} value={cam.margin} onChange={(v) => setCam({ ...cam, margin: v })} />
            <Slider label="Поворот лисички" min={-60} max={60} step={1} value={cam.yaw} onChange={(v) => setCam({ ...cam, yaw: v })} />
          </div>

          <div className="lx-glass lx-rim space-y-2 p-4">
            <p className="font-semibold">Свет</p>
            <Slider label="Основной тёплый" min={0} max={5} step={0.1} value={light.key} onChange={(v) => setLight({ ...light, key: v })} />
            <Slider label="Контровой (портал)" min={0} max={5} step={0.1} value={light.rim} onChange={(v) => setLight({ ...light, rim: v })} />
            <Slider label="Небо / пол" min={0} max={3} step={0.05} value={light.hemi} onChange={(v) => setLight({ ...light, hemi: v })} />
            <Slider label="Изумрудный" min={0} max={2} step={0.05} value={light.emerald} onChange={(v) => setLight({ ...light, emerald: v })} />
            <Slider label="Окружение" min={0} max={1.5} step={0.02} value={light.env} onChange={(v) => setLight({ ...light, env: v })} />
            <Slider label="Экспозиция" min={0.5} max={1.6} step={0.02} value={light.exposure} onChange={(v) => setLight({ ...light, exposure: v })} />
          </div>

          <div className="lx-glass lx-rim flex flex-wrap gap-2 p-4">
            <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => setForce(force === "3d" ? "2d" : "3d")}>Показать {force === "3d" ? "2D" : "3D"}</button>
            <button className="lx-btn-ghost ds-press rounded-full px-3 py-1.5" onClick={() => setPhone(!phone)}>{phone ? "Размер компьютера" : "Размер телефона"}</button>
          </div>
        </aside>
      </div>
    </main>
  )
}
