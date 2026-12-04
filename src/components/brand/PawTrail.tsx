"use client"

import { useEffect } from "react"

/**
 * «Волшебные следы»: three sand paw prints appear one after another along a diagonal above the main
 * buttons and dissolve. One listener for the whole site, so it works on every page without wrapping
 * each button; the prints live on <body>, outside the page that may unmount on navigation.
 * It never cancels the click and never delays the action.
 *
 * A button gets the trail when it is marked `data-paw`, or when it is a primary action whose text starts
 * with «Начать», «Продолжить», «Далее» or «Проверить». `data-paw="off"` opts out.
 */

const PAW_SVG =
  '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false"><g fill="currentColor"><ellipse cx="12" cy="17" rx="4.3" ry="6.3" transform="rotate(-23 12 17)"/><ellipse cx="21" cy="10" rx="4.1" ry="6.5"/><ellipse cx="30" cy="10" rx="4.1" ry="6.5"/><ellipse cx="39" cy="17" rx="4.3" ry="6.3" transform="rotate(23 39 17)"/><path d="M25 20C18 20 17 27 12 31C6 37 13 43 20 39Q25 36 30 39C37 43 44 37 38 31C33 27 32 20 25 20Z"/></g></svg>'

const ACTION_WORDS = /^(начать|продолжить|далее|проверить|התחל|המשך|הבא|בדוק)/i
const STEP_MS = 150
const PRINT_MS = 800
const MAX_ACTIVE = 9

function isPawTarget(el: HTMLElement) {
  const mark = el.getAttribute("data-paw")
  if (mark === "off") return false
  if (mark !== null) return true
  const text = (el.textContent ?? "").replace(/\s+/g, " ").trim()
  return ACTION_WORDS.test(text)
}

export function PawTrail() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    const busy = new WeakSet<Element>()
    let active = 0

    function onClick(e: MouseEvent) {
      const target = e.target as Element | null
      const el = target?.closest<HTMLElement>("button, a, [role='button']")
      if (!el || !isPawTarget(el)) return
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return
      if (el.closest(".lx-classic")) return
      if (busy.has(el)) return

      if (reduce.matches) {
        el.classList.add("lx-paw-flash")
        window.setTimeout(() => el.classList.remove("lx-paw-flash"), 450)
        return
      }
      if (active >= MAX_ACTIVE) return

      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      busy.add(el)
      window.setTimeout(() => busy.delete(el), STEP_MS * 2 + PRINT_MS)

      const size = Math.max(18, Math.min(26, r.height * 0.5))
      const rtl = getComputedStyle(el).direction === "rtl"
      for (let i = 0; i < 3; i++) {
        const p = document.createElement("span")
        p.className = "lx-paw"
        p.setAttribute("aria-hidden", "true")
        p.innerHTML = PAW_SVG
        const along = rtl ? 0.83 - i * 0.32 : 0.17 + i * 0.32
        p.style.width = `${size}px`
        p.style.height = `${size}px`
        p.style.left = `${r.left + r.width * along - size / 2}px`
        // Above the button, climbing along the diagonal, never over its label
        p.style.top = `${r.top - size * 0.95 - i * 7}px`
        p.style.setProperty("--lx-delay", `${i * STEP_MS}ms`)
        p.style.setProperty("--lx-rot", rtl ? "-35deg" : "35deg")
        active++
        let gone = false
        const remove = () => { if (gone) return; gone = true; active--; p.remove() }
        p.addEventListener("animationend", remove, { once: true })
        window.setTimeout(remove, i * STEP_MS + PRINT_MS + 300)
        document.body.appendChild(p)
      }
    }

    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])

  return null
}
