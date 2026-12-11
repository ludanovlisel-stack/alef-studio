"use client"

import { useCallback, useEffect, useRef, useState } from "react"

type Sea = { ctx: AudioContext; master: GainNode; lp: BiquadFilterNode }

/** Surf made in the browser (no sound file): soft brown noise that swells and ebbs like waves */
function build(): Sea {
  const ctx = new AudioContext()
  const len = ctx.sampleRate * 8
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  // the loop's two ends meet, so there is no click every 8 seconds
  const drift = d[len - 1] - d[0]
  for (let i = 0; i < len; i++) d[i] -= (drift * i) / (len - 1)

  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 900
  const swell = ctx.createGain()
  swell.gain.value = 0.5
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.11
  const depth = ctx.createGain()
  depth.gain.value = 0.38
  lfo.connect(depth).connect(swell.gain)
  const master = ctx.createGain()
  master.gain.value = 0
  src.connect(lp).connect(swell).connect(master).connect(ctx.destination)
  src.start()
  lfo.start()
  return { ctx, master, lp }
}

/** The optional sound of the sea: off until the visitor turns it on; muffled indoors */
export function useSeaSound(indoors: boolean) {
  const [on, setOn] = useState(false)
  const sea = useRef<Sea | null>(null)

  const toggle = useCallback(() => {
    setOn((was) => {
      try {
        const s = (sea.current ??= build())
        const t = s.ctx.currentTime
        s.master.gain.cancelScheduledValues(t)
        if (!was) {
          void s.ctx.resume()
          s.master.gain.setTargetAtTime(0.45, t, 0.7)
        } else {
          s.master.gain.setTargetAtTime(0, t, 0.25)
        }
        return !was
      } catch {
        return false
      }
    })
  }, [])

  useEffect(() => {
    const s = sea.current
    if (s) s.lp.frequency.setTargetAtTime(indoors ? 280 : 900, s.ctx.currentTime, 0.5)
  }, [indoors])

  useEffect(() => () => void sea.current?.ctx.close(), [])

  return { on, toggle }
}
