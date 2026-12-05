// Browser only: a recording (WebM from Chrome, MP4 from Safari) turned into a plain 16 kHz mono WAV.
// Speech services read WAV without fail, while WebM straight from MediaRecorder has no duration
// in its header and can be refused as "corrupted". 16 kHz is what speech recognition uses anyway.

const RATE = 16000

/** The WAV and the length of the recording in seconds; null when the browser cannot decode it */
export async function toWav16k(recording: Blob): Promise<{ blob: Blob; seconds: number } | null> {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  const Ctx = w.AudioContext ?? w.webkitAudioContext
  if (!Ctx || typeof OfflineAudioContext === "undefined") return null
  const ctx = new Ctx()
  try {
    const decoded = await ctx.decodeAudioData(await recording.arrayBuffer())
    // Resampled and mixed down to one channel by rendering offline
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * RATE)), RATE)
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const pcm = (await offline.startRendering()).getChannelData(0)

    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2))
    const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(at + i, s.charCodeAt(i)) }
    text(0, "RIFF")
    out.setUint32(4, 36 + pcm.length * 2, true)
    text(8, "WAVE")
    text(12, "fmt ")
    out.setUint32(16, 16, true) // size of the format block
    out.setUint16(20, 1, true) // PCM
    out.setUint16(22, 1, true) // mono
    out.setUint32(24, RATE, true)
    out.setUint32(28, RATE * 2, true) // bytes per second
    out.setUint16(32, 2, true) // bytes per sample
    out.setUint16(34, 16, true) // bits per sample
    text(36, "data")
    out.setUint32(40, pcm.length * 2, true)
    for (let i = 0; i < pcm.length; i++) {
      const s = Math.max(-1, Math.min(1, pcm[i]))
      out.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    }
    return { blob: new Blob([out.buffer], { type: "audio/wav" }), seconds: decoded.duration }
  } catch {
    return null
  } finally {
    void ctx.close()
  }
}
