"use client"

import { useEffect } from "react"

/**
 * «Волшебные следы»: three sand paw prints appear one after another along a diagonal above a pressed
 * button and dissolve. One listener for the whole site (in the capture phase, so buttons that stop their
 * clicks still get it); the prints live on <body>, outside the page that may unmount on navigation.
 * It never cancels the click and never delays the action.
 *
 * Every button gets the trail: <button>, role button/tab/menuitem/switch, submit inputs, and links that
 * look like buttons (laid out as blocks, not words inside a sentence). `data-paw` forces it on a link,
 * `data-paw="off"` opts out. Near the top of the screen the prints go below the button instead.
 */

const PAW_SVG =
  '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" focusable="false"><g fill="currentColor"><ellipse cx="12" cy="17" rx="4.3" ry="6.3" transform="rotate(-23 12 17)"/><ellipse cx="21" cy="10" rx="4.1" ry="6.5"/><ellipse cx="30" cy="10" rx="4.1" ry="6.5"/><ellipse cx="39" cy="17" rx="4.3" ry="6.3" transform="rotate(23 39 17)"/><path d="M25 20C18 20 17 27 12 31C6 37 13 43 20 39Q25 36 30 39C37 43 44 37 38 31C33 27 32 20 25 20Z"/></g></svg>'

const CLICKABLE =
  "button, a[href], summary, input[type='submit'], input[type='button'], input[type='reset'], [role='button'], [role='tab'], [role='menuitem'], [role='switch']"
const STEP_MS = 150
const PRINT_MS = 800
const MAX_ACTIVE = 9

function isPawTarget(el: HTMLElement) {
  const mark = el.getAttribute("data-paw")
  if (mark === "off") return false
  if (mark !== null) return true
  // a link inside running text is a word, not a button
  if (el.tagName === "A") return getComputedStyle(el).display !== "inline"
  return true
}

export function PawTrail() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    const busy = new WeakSet<Element>()
    let active = 0

    function onClick(e: MouseEvent) {
      const target = e.target as Element | null
      const el = target?.closest<HTMLElement>(CLICKABLE)
      if (!el || !isPawTarget(el)) return
      if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return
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

      const size = Math.max(16, Math.min(26, r.height * 0.5))
      const rtl = getComputedStyle(el).direction === "rtl"
      // small buttons: the prints still step apart, around the middle
      const span = Math.max(r.width * 0.66, size * 1.9)
      const below = r.top < size * 1.6 + 8
      for (let i = 0; i < 3; i++) {
        const p = document.createElement("span")
        p.className = "lx-paw"
        p.setAttribute("aria-hidden", "true")
        p.innerHTML = PAW_SVG
        const step = (rtl ? 2 - i : i) / 2 - 0.5
        p.style.width = `${size}px`
        p.style.height = `${size}px`
        p.style.left = `${Math.min(window.innerWidth - size - 2, Math.max(2, r.left + r.width / 2 + span * step - size / 2))}px`
        // Above the button (below it at the top of the screen), stepping along a diagonal, never over its label
        p.style.top = below ? `${r.bottom + size * 0.1 + i * 7}px` : `${r.top - size * 0.95 - i * 7}px`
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

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])

  return null
}
