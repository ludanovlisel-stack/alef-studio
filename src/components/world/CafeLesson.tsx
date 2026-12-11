"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowRight, Check, Coffee, RotateCcw, Volume2, X } from "lucide-react"
import { CARD, CHOICE, SENTENCE } from "@/components/home/TryTask"

/**
 * The café: a one-minute sample lesson at a table by the sea, on the glass panel of the room.
 * The phrase is the mock-up's own; the word card, the choice and the phrase to build are the studio's
 * beginner lesson (the same as the sample further down the page), with its vowel marks.
 * Nothing is sent or saved.
 */

const ORDER = { he: "אני רוצה קפה", ru: "Я хочу кофе" }
const STEPS = ["Фраза", "Слово", "Перевод", "Заказ"] as const
// The words of the phrase in a fixed mixed order: the same for every visitor and on the server
const POOL = [2, 0, 1]

/** The browser's own Hebrew voice, when it has one (nothing is sent anywhere) */
function useHebrewVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return
    const pick = () => setVoice(window.speechSynthesis.getVoices().find((v) => /^(he|iw)\b/i.test(v.lang)) ?? null)
    pick()
    window.speechSynthesis.addEventListener("voiceschanged", pick)
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", pick)
      window.speechSynthesis.cancel()
    }
  }, [])
  const say = (text: string) => {
    if (!voice) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voice
    u.lang = voice.lang
    u.rate = 0.82
    window.speechSynthesis.speak(u)
  }
  return { can: !!voice, say }
}

export function CafeLesson({ onTrial, onHow }: { onTrial: () => void; onHow: () => void }) {
  const [step, setStep] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [built, setBuilt] = useState<number[]>([])
  const voice = useHebrewVoice()
  const stage = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  // Each new step takes the keyboard focus, so the button that was pressed never leaves it on nothing
  useEffect(() => {
    if (!moved.current) return
    stage.current?.focus({ preventScroll: true })
  }, [step])
  const goTo = (n: number) => { moved.current = true; setStep(n) }

  const done = built.length === SENTENCE.words.length
  const right = done && built.every((w, i) => w === i)
  const finished = step === 4

  function restart() {
    setFlipped(false); setPicked(null); setBuilt([]); goTo(0)
  }

  return (
    <>
      <h2 id="jw-cafe-title" className="jw-shop-title" tabIndex={-1}>Закажите кофе</h2>
      <p className="jw-shop-lead">Пробный урок за столиком у моря: одна минута, без регистрации, ничего не сохраняется.</p>

      <ol className="jw-steps" aria-label="Шаги урока">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} data-done={i < step || finished ? "" : undefined}>
            <span aria-hidden="true">{i < step || finished ? <Check /> : i + 1}</span> {s}
          </li>
        ))}
      </ol>

      <div ref={stage} className="jw-lesson" tabIndex={-1} aria-live="polite">
        {step === 0 && (
          <>
            <p className="jw-hint">Вы за столиком у моря. Подошёл бариста — скажите ему:</p>
            <div className="jw-phrase">
              <span lang="he" dir="rtl">{ORDER.he}</span>
              {voice.can && (
                <button type="button" className="jw-say" onClick={() => voice.say(ORDER.he)} aria-label="Послушать фразу на иврите">
                  <Volume2 aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="jw-phrase-ru">{ORDER.ru}</p>
            <button type="button" className="jw-btn jw-btn-wide" onClick={() => { voice.say(ORDER.he); goTo(1) }}>
              Ответить
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <p className="jw-hint">Главное слово заказа. Нажмите на карточку, чтобы увидеть перевод.</p>
            <button type="button" className="jw-card" onClick={() => { setFlipped((f) => !f); if (!flipped) voice.say(CARD.he) }} aria-pressed={flipped}>
              {flipped ? (
                <>
                  <span className="jw-card-ru">{CARD.ru}</span>
                  <span className="jw-card-tr">{CARD.tr}</span>
                </>
              ) : (
                <span lang="he" dir="rtl" className="jw-card-he">{CARD.he}</span>
              )}
            </button>
            <button type="button" className="jw-btn" disabled={!flipped} onClick={() => goTo(2)}>
              Дальше <ArrowRight aria-hidden="true" />
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <p className="jw-hint">
              Бариста спрашивает, добавить ли <span lang="he" dir="rtl" className="jw-he-inline">{CHOICE.he}</span>. Что это значит?
            </p>
            <div className="jw-options">
              {CHOICE.options.map((o) => {
                const chosen = picked === o
                const ok = o === CHOICE.answer
                return (
                  <button
                    key={o}
                    type="button"
                    className="jw-opt"
                    data-state={chosen ? (ok ? "right" : "wrong") : undefined}
                    onClick={() => setPicked(o)}
                    disabled={picked === CHOICE.answer}
                  >
                    {chosen && (ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />)} {o}
                  </button>
                )
              })}
            </div>
            <p className="jw-feedback">
              {picked === CHOICE.answer ? `Верно: ${CHOICE.he} (${CHOICE.tr}) — молоко` : picked ? "Не совсем — попробуйте ещё раз" : ""}
            </p>
            <button type="button" className="jw-btn" disabled={picked !== CHOICE.answer} onClick={() => goTo(3)}>
              Дальше <ArrowRight aria-hidden="true" />
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <p className="jw-hint">
              Закажите целиком: <b>«{SENTENCE.ru}»</b> Нажимайте слова по порядку — иврит читается справа налево.
            </p>
            <div className="jw-build" dir="rtl" lang="he">
              {built.length === 0 && <span dir="ltr" lang="ru" className="jw-build-empty">Здесь соберётся заказ</span>}
              {built.map((w, i) => (
                <button
                  key={`${w}-${i}`}
                  type="button"
                  className="jw-chip jw-chip-on"
                  onClick={() => !right && setBuilt((b) => b.filter((_, k) => k !== i))}
                  aria-label={`${SENTENCE.words[w]} — убрать`}
                >
                  {SENTENCE.words[w]}
                </button>
              ))}
            </div>
            <div className="jw-pool" dir="rtl" lang="he">
              {POOL.filter((w) => !built.includes(w)).map((w) => (
                <button key={w} type="button" className="jw-chip" onClick={() => setBuilt((b) => [...b, w])}>
                  {SENTENCE.words[w]}
                </button>
              ))}
            </div>
            <p className="jw-feedback">
              {right ? "Верно!" : done ? "Порядок другой — нажмите на слово, чтобы убрать его" : ""}
            </p>
            <button type="button" className="jw-btn" disabled={!right} onClick={() => { voice.say(SENTENCE.words.join(" ")); goTo(4) }}>
              Сделать заказ <ArrowRight aria-hidden="true" />
            </button>
          </>
        )}

        {step === 4 && (
          <div className="jw-done">
            <span className="jw-done-cup" aria-hidden="true"><Coffee /></span>
            <p className="jw-done-title">Заказ принят!</p>
            <p className="jw-done-he" lang="he" dir="rtl">{SENTENCE.words.join(" ")}</p>
            <p className="jw-done-tr">{SENTENCE.tr} — кофе с молоком</p>
            <p className="jw-hint">
              Это кусочек настоящего урока. В уроках LexIvrit такие задания проверяются сразу, а на занятиях с преподавателем вы проговариваете их вслух.
            </p>
            <div className="jw-done-actions">
              <button type="button" className="jw-btn" onClick={onTrial}>Бесплатное пробное занятие</button>
              <button type="button" className="jw-btn jw-btn-ghost" onClick={onHow}>Как проходят занятия</button>
            </div>
          </div>
        )}
      </div>

      <div className="jw-shop-foot">
        <button type="button" className="jw-restart" onClick={restart}>
          <RotateCcw aria-hidden="true" /> Начать заново
        </button>
        {!finished && <span>В уроках таких заданий больше — с автопроверкой</span>}
      </div>
    </>
  )
}
