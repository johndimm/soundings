import { createHash, timingSafeEqual } from 'node:crypto'
import type { PlaybackLogEntry } from '@/app/lib/playbackLog'
import { isVideoGone } from '@/app/lib/youtubeVideoGone'
import { kvListPush, kvListRange } from '@/app/lib/kvStore'

const LOG_KEY = 'earprint:playback-log:v1'
const MAX_ENTRIES = 5000

const count = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(0, Math.floor(v)), 100_000) : 0

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || typeof b.videoId !== 'string' || !/^[\w-]{11}$/.test(b.videoId) || typeof b.ok !== 'boolean') {
    return Response.json({ ok: false }, { status: 400 })
  }
  const host = req.headers.get('host')?.slice(0, 80) ?? ''
  // Vercel opens each new deployment at its own URL to take a preview image; that isn't listening.
  if (host === process.env.VERCEL_URL) return Response.json({ ok: true, skipped: true })
  const entry: PlaybackLogEntry = {
    t: Date.now(),
    videoId: b.videoId,
    ok: b.ok,
    ...(typeof b.code === 'number' ? { code: count(b.code) } : {}),
    ...(b.ok ? {} : { gone: await isVideoGone(b.videoId) }),
    device: typeof b.device === 'string' && /^\w{1,12}$/.test(b.device) ? b.device : 'unknown',
    host,
    loads10m: count(b.loads10m),
    loads1h: count(b.loads1h),
    loads24h: count(b.loads24h),
  }
  const saved = await kvListPush(LOG_KEY, entry, MAX_ENTRIES)
  return Response.json({ ok: saved }, { status: saved ? 200 : 503 })
}

const sha256 = (s: string) => createHash('sha256').update(s).digest()

/** Reading the log needs PLAYBACK_LOG_PASSWORD. With none configured, nobody can read it. */
function mayRead(req: Request): boolean {
  const password = process.env.PLAYBACK_LOG_PASSWORD
  if (!password) return false
  const given = req.headers.get('authorization') ?? ''
  return timingSafeEqual(sha256(given), sha256(`Bearer ${encodeURIComponent(password)}`))
}

export async function GET(req: Request) {
  if (!mayRead(req)) {
    return Response.json({ error: 'password required' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  }
  const entries = await kvListRange<PlaybackLogEntry>(LOG_KEY, MAX_ENTRIES)
  if (!entries) return Response.json({ error: 'log store unavailable' }, { status: 503 })
  return Response.json(entries, { headers: { 'Cache-Control': 'no-store' } })
}
