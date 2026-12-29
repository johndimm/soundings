'use client'

import { useEffect, useState } from 'react'
import AppHeader from '@/app/components/AppHeader'
import { loadBrowseCatalog } from '@/app/lib/browseCatalog'
import type { PlaybackLogEntry } from '@/app/lib/playbackLog'

const PASSWORD_KEY = 'earprint-log-password'

const BUCKETS = [
  { label: '1–5', max: 5 },
  { label: '6–10', max: 10 },
  { label: '11–20', max: 20 },
  { label: '21–40', max: 40 },
  { label: 'over 40', max: Infinity },
]

const when = (t: number) =>
  new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function failRate(entries: PlaybackLogEntry[]) {
  const failed = entries.filter(e => !e.ok).length
  return entries.length ? `${failed} of ${entries.length} failed (${Math.round((100 * failed) / entries.length)}%)` : '—'
}

export default function PlaybackLogPage() {
  const [entries, setEntries] = useState<PlaybackLogEntry[] | null>(null)
  const [error, setError] = useState(false)
  const [locked, setLocked] = useState<'ask' | 'wrong' | null>(null)
  const [names, setNames] = useState<Map<string, string>>(new Map())

  const load = async (password: string) => {
    setError(false)
    try {
      const r = await fetch('/api/playback-log', {
        headers: { Authorization: `Bearer ${encodeURIComponent(password)}` },
      })
      if (r.status === 401) {
        sessionStorage.removeItem(PASSWORD_KEY)
        setLocked('wrong')
        return
      }
      if (!r.ok) throw new Error(String(r.status))
      setEntries(await r.json())
      setLocked(null)
      sessionStorage.setItem(PASSWORD_KEY, password)
    } catch {
      setError(true)
    }
  }

  useEffect(() => {
    // Kept for this tab only, so a reload doesn't ask again.
    const saved = sessionStorage.getItem(PASSWORD_KEY)
    if (saved) void load(saved)
    else setLocked('ask')
    loadBrowseCatalog()
      .then(songs => setNames(new Map(songs.filter(s => s.videoId).map(s => [s.videoId!, `${s.artist} — ${s.title}`]))))
      .catch(() => {})
  }, [])

  // Entries are newest first, so each track's attempts are too.
  const byVideo = new Map<string, PlaybackLogEntry[]>()
  for (const e of entries ?? []) byVideo.set(e.videoId, [...(byVideo.get(e.videoId) ?? []), e])
  const failedTracks = [...byVideo.entries()]
    .filter(([, attempts]) => attempts.some(e => !e.ok))
    .map(([videoId, attempts]) => {
      const failures = attempts.filter(e => !e.ok)
      const latest = failures[0]
      return {
        videoId,
        failures,
        workedBefore: attempts.find(e => e.ok && e.t < latest.t),
        workedSince: attempts.find(e => e.ok && e.t > latest.t),
      }
    })
    .sort((a, b) => b.failures[0].t - a.failures[0].t)
  const workedBeforeCount = failedTracks.filter(f => f.workedBefore).length

  return (
    <div className="flex min-h-screen scheme-dark flex-col bg-zinc-950 text-sm text-zinc-200">
      <AppHeader />
      <main className="mx-auto w-full max-w-[800px] space-y-6 p-4">
        <h1 className="text-xl font-semibold">Failed tracks and playback log</h1>
        {error && <p className="text-red-400">The log could not be loaded.</p>}
        {!entries && !error && !locked && <p className="text-zinc-400">Loading…</p>}
        {locked && (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={e => {
              e.preventDefault()
              void load(String(new FormData(e.currentTarget).get('password') ?? ''))
            }}
          >
            <label htmlFor="log-password">Password</label>
            <input
              id="log-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="rounded border border-zinc-600 px-2 py-1 text-base"
            />
            <button type="submit" className="rounded bg-zinc-200 px-3 py-1.5 text-zinc-900">Open report</button>
            {locked === 'wrong' && <p role="alert" className="w-full text-red-400">That password didn’t work.</p>}
          </form>
        )}
        {entries && (
          <>
            <p>{failRate(entries)}. Recording began December 24, 2026; the newest 5,000 attempts are kept.</p>
            <section>
              <h2 className="font-semibold">Failed tracks ({failedTracks.length})</h2>
              {failedTracks.length === 0 ? (
                <p className="text-zinc-400">No failures recorded.</p>
              ) : (
                <>
                  <p className="mb-2 text-zinc-400">{workedBeforeCount} of {failedTracks.length} had played before they failed.</p>
                  <ul className="divide-y divide-zinc-800">
                    {failedTracks.map(({ videoId, failures, workedBefore, workedSince }) => (
                      <li key={videoId} className="py-2">
                        <a className="font-medium underline" href={`https://www.youtube.com/watch?v=${videoId}`}>
                          {names.get(videoId) ?? videoId}
                        </a>
                        <div className="text-red-400">
                          Failed {failures.slice(0, 5).map(e => when(e.t)).join('; ')}
                          {failures.length > 5 && ` and ${failures.length - 5} more times`}
                        </div>
                        <div className={workedBefore ? 'text-emerald-400' : 'text-zinc-400'}>
                          {workedBefore ? `Worked before: last played ${when(workedBefore.t)}` : 'No earlier play recorded'}
                        </div>
                        {failures[0].gone !== undefined && (
                          <div>{failures[0].gone ? 'No longer on YouTube' : 'Still on YouTube, but it refused to play'}</div>
                        )}
                        {workedSince && <div className="text-emerald-400">Working again: played {when(workedSince.t)}</div>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Failures by how many videos were loaded in the previous 10 minutes</h2>
              <table className="w-full text-left">
                <tbody>
                  {BUCKETS.map((b, i) => (
                    <tr key={b.label} className="border-t border-zinc-800">
                      <th className="py-1 font-normal">{b.label}</th>
                      <td>{failRate(entries.filter(e => e.loads10m <= b.max && e.loads10m > (BUCKETS[i - 1]?.max ?? -1)))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Latest attempts</h2>
              <ul className="divide-y divide-zinc-800">
                {entries.slice(0, 100).map(e => (
                  <li key={`${e.t}-${e.videoId}`} className="flex flex-wrap gap-x-3 py-1">
                    <span className={e.ok ? 'text-emerald-400' : 'text-red-400'}>{e.ok ? 'played' : `error ${e.code ?? '?'}`}</span>
                    <span>{names.get(e.videoId) ?? e.videoId}</span>
                    <span className="text-zinc-400">
                      {when(e.t)} · {e.loads10m} in 10 min, {e.loads1h} in 1 h, {e.loads24h} in 24 h · {e.host} · device {e.device}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
