"use client"

// Short right/wrong sounds for the kids games and missions. There is no speech:
// the browser voices read Hebrew robotically and often wrongly.

let audio: AudioContext | null = null

/** A short happy arpeggio for a right answer, a soft low "boop" for a wrong one */
export function chime(ok: boolean) {
  try {
    audio ??= new AudioContext()
    const notes = ok ? [523, 659, 784, 1047] : [330, 247]
    const t0 = audio.currentTime
    notes.forEach((freq, i) => {
      const osc = audio!.createOscillator()
      const gain = audio!.createGain()
      osc.type = ok ? "triangle" : "sine"
      osc.frequency.value = freq
      const start = t0 + i * (ok ? 0.08 : 0.14)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25)
      osc.connect(gain).connect(audio!.destination)
      osc.start(start)
      osc.stop(start + 0.3)
    })
  } catch {
    // Sound is a bonus: some browsers block audio until the first tap
  }
}
