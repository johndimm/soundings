'use client'

import { useEffect, useState } from 'react'
import AppHeader from '@/app/components/AppHeader'
import { loadBrowseCatalog } from '@/app/lib/browseCatalog'
import type { PlaybackLogEntry } from '@/app/lib/playbackLog'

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
  const [names, setNames] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    fetch('/api/playback-log')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setEntries)
      .catch(() => setError(true))
    loadBrowseCatalog()
      .then(songs => setNames(new Map(songs.filter(s => s.videoId).map(s => [s.videoId!, `${s.artist} — ${s.title}`]))))
      .catch(() => {})
  }, [])

  const byVideo = new Map<string, PlaybackLogEntry[]>()
  for (const e of entries ?? []) byVideo.set(e.videoId, [...(byVideo.get(e.videoId) ?? []), e])
  const videos = [...byVideo.entries()]
  const mixed = videos.filter(([, es]) => es.some(e => e.ok) && es.some(e => !e.ok))
  const alwaysBad = videos.filter(([, es]) => es.length > 1 && es.every(e => !e.ok))

  const history = (es: PlaybackLogEntry[]) =>
    [...es].reverse().map(e => (
      <span key={`${e.t}-${e.device}`} className={`mr-3 inline-block ${e.ok ? 'text-emerald-700' : 'text-red-700'}`}>
        {e.ok ? 'played' : `error ${e.code ?? '?'}`} {when(e.t)}
      </span>
    ))

  const list = (rows: [string, PlaybackLogEntry[]][], empty: string) =>
    rows.length === 0 ? (
      <p className="text-zinc-500">{empty}</p>
    ) : (
      <ul className="divide-y divide-zinc-200">
        {rows.map(([id, es]) => (
          <li key={id} className="py-2">
            <a className="font-medium underline" href={`https://www.youtube.com/watch?v=${id}`}>{names.get(id) ?? id}</a>
            <div className="text-xs">{history(es)}</div>
          </li>
        ))}
      </ul>
    )

  return (
    <div className="flex min-h-screen flex-col bg-white text-sm text-zinc-900">
      <AppHeader />
      <main className="mx-auto w-full max-w-[800px] space-y-6 p-4">
        <h1 className="text-xl font-semibold">Playback log</h1>
        {error && <p className="text-red-700">The log could not be loaded.</p>}
        {!entries && !error && <p className="text-zinc-500">Loading…</p>}
        {entries && (
          <>
            <p>{failRate(entries)}. Newest 5,000 attempts are kept.</p>
            <section>
              <h2 className="mb-2 font-semibold">Failures by how many videos were loaded in the previous 10 minutes</h2>
              <table className="w-full text-left">
                <tbody>
                  {BUCKETS.map((b, i) => (
                    <tr key={b.label} className="border-t border-zinc-200">
                      <th className="py-1 font-normal">{b.label}</th>
                      <td>{failRate(entries.filter(e => e.loads10m <= b.max && e.loads10m > (BUCKETS[i - 1]?.max ?? -1)))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Sometimes played, sometimes failed ({mixed.length})</h2>
              {list(mixed, 'None yet.')}
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Failed every time, tried more than once ({alwaysBad.length})</h2>
              {list(alwaysBad, 'None yet.')}
            </section>
            <section>
              <h2 className="mb-2 font-semibold">Latest attempts</h2>
              <ul className="divide-y divide-zinc-200">
                {entries.slice(0, 100).map(e => (
                  <li key={`${e.t}-${e.videoId}`} className="flex flex-wrap gap-x-3 py-1">
                    <span className={e.ok ? 'text-emerald-700' : 'text-red-700'}>{e.ok ? 'played' : `error ${e.code ?? '?'}`}</span>
                    <span>{names.get(e.videoId) ?? e.videoId}</span>
                    <span className="text-zinc-500">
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
