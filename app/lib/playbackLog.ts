export type PlaybackLogEntry = {
  /** Epoch ms */
  t: number
  videoId: string
  ok: boolean
  /** YouTube IFrame API error code when `ok` is false */
  code?: number
  /** On failures: YouTube says the video itself is removed, private or not embeddable */
  gone?: boolean
  /** Random per-browser id, so usage on one device can be told apart from another */
  device: string
  host: string
  /** Videos this browser asked YouTube for in the trailing window, including this one */
  loads10m: number
  loads1h: number
  loads24h: number
}

const LOADS_KEY = 'earprint-embed-loads'
const DEVICE_KEY = 'earprint-device-id'
const MIN = 60_000

function readLoads(now: number): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOADS_KEY) ?? '[]') as number[]
    return raw.filter(t => now - t < 24 * 60 * MIN)
  } catch {
    return []
  }
}

export function noteEmbedLoad() {
  const now = Date.now()
  try {
    localStorage.setItem(LOADS_KEY, JSON.stringify([...readLoads(now), now]))
  } catch {}
}

export function deviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY)
    if (existing) return existing
    const id = Math.random().toString(36).slice(2, 8)
    localStorage.setItem(DEVICE_KEY, id)
    return id
  } catch {
    return 'unknown'
  }
}

export function recordPlayback(videoId: string, ok: boolean, code?: number) {
  const now = Date.now()
  const loads = readLoads(now)
  const within = (ms: number) => loads.filter(t => now - t < ms).length
  void fetch('/api/playback-log', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      videoId,
      ok,
      code,
      device: deviceId(),
      loads10m: within(10 * MIN),
      loads1h: within(60 * MIN),
      loads24h: loads.length,
    }),
  }).catch(() => {})
}
