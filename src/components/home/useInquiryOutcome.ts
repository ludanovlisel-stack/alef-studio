"use client"

import { useEffect, useState } from "react"
import type { InquiryOutcome } from "@/components/world/Reception"

/**
 * What the trial-lesson form said after sending: /api/inquiry comes back with ?submitted=1 or ?error=…
 * Read in the browser, after the page has shown: the home page is then built once and served from the cache,
 * instead of being rebuilt on the server for every visitor (Vercel's free CPU limit, 20.12.2026).
 */
export function useInquiryOutcome(): InquiryOutcome {
  const [outcome, setOutcome] = useState<InquiryOutcome>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is known only in the browser
    setOutcome(q.get("submitted") ? "sent" : q.get("error"))
  }, [])
  return outcome
}
