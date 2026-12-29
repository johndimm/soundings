'use client'

import { useEffect, useState } from 'react'
import { MY_SETS, artistKey, type FlatSong } from '@/app/lib/browseCatalog'
import { MAX_REQUEST_LENGTH, loadMyRequests, rememberMyRequest, type MyRequest } from '@/app/lib/musicRequests'
import { deviceId } from '@/app/lib/playbackLog'

/** Artists and sets we already have by these words, biggest first. */
function alreadyHere(songs: FlatSong[], words: string) {
  const q = artistKey(words)
  if (q.length < 3) return []
  const found = new Map<string, { label: string; count: number; sel: Partial<FlatSong> }>()
  for (const s of songs) {
    if (!s.videoId) continue
    if (artistKey(s.artistName).includes(q)) {
      const key = `a:${s.artistName}`
      found.set(key, { label: s.artistName, count: (found.get(key)?.count ?? 0) + 1, sel: { artistName: s.artistName } })
    }
    if (artistKey(s.set).includes(q) || artistKey(s.channel).includes(q)) {
      const key = `s:${s.channel}:${s.set}`
      found.set(key, {
        label: s.set,
        count: (found.get(key)?.count ?? 0) + 1,
        sel: { channelGroup: s.channelGroup, channel: s.channel, set: s.set },
      })
    }
  }
  return [...found.values()].sort((a, b) => b.count - a.count).slice(0, 5)
}

export default function AskForMusic({ songs, onShow }: { songs: FlatSong[]; onShow: (sel: Partial<FlatSong>) => void }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [requests, setRequests] = useState<MyRequest[]>([])

  useEffect(() => {
    loadMyRequests().then(setRequests).catch(() => {})
  }, [])

  const looking = requests.some(r => r.looking)
  useEffect(() => {
    if (!looking) return
    const t = setInterval(() => { loadMyRequests().then(setRequests).catch(() => {}) }, 5000)
    return () => clearInterval(t)
  }, [looking])

  const send = async () => {
    setSending(true)
    setError('')
    try {
      const r = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, device: deviceId() }),
      })
      const body = await r.json()
      if (!r.ok) throw new Error(body.error)
      rememberMyRequest(body.id)
      setRequests(rs => [body, ...rs.filter(x => x.id !== body.id)])
      setText('')
    } catch (e) {
      setError((e instanceof Error && e.message) || 'That didn’t go through. Please try again.')
    } finally {
      setSending(false)
    }
  }

  const here = alreadyHere(songs, text)

  return (
    <div className="space-y-2 pb-1 pt-2 text-sm text-zinc-200">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={e => {
          e.preventDefault()
          void send()
        }}
      >
        <label htmlFor="ask-for-music" className="w-full text-zinc-300">
          An artist, an album, a style, a moment in history: what should we find?
        </label>
        <input
          id="ask-for-music"
          value={text}
          onChange={e => setText(e.target.value)}
          maxLength={MAX_REQUEST_LENGTH}
          placeholder="Julian Bream playing the lute"
          autoComplete="off"
          className="min-w-0 flex-1 rounded border border-zinc-600 px-2 py-1.5 text-base placeholder:text-zinc-400"
        />
        <button
          type="submit"
          disabled={sending || text.trim().length < 2}
          className="shrink-0 rounded bg-indigo-600 px-3 py-1.5 font-medium text-white disabled:bg-zinc-700 disabled:text-zinc-400"
        >
          {sending ? 'Sending…' : 'Find it'}
        </button>
      </form>
      {error && <p role="alert" className="text-red-400">{error}</p>}

      {here.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-zinc-300">Already here:</span>
          {here.map(h => (
            <button
              key={h.label + JSON.stringify(h.sel)}
              type="button"
              onClick={() => onShow(h.sel)}
              className="rounded-full bg-indigo-950 px-2.5 py-1 text-left text-indigo-200 hover:bg-indigo-900"
            >
              {h.label} ({h.count})
            </button>
          ))}
        </div>
      )}

      <p className="text-xs text-zinc-400">This usually takes less than a minute. Good sets may be added for everyone, so leave out anything private.</p>

      {requests.length > 0 && (
        <ul aria-label="Your requests" className="max-h-40 divide-y divide-zinc-800 overflow-y-auto border-t border-zinc-800">
          {requests.map(r => (
            <li key={r.id} className="py-1.5">
              <span className="font-medium">{r.text}</span>{' '}
              {r.status === 'waiting' && (
                <span role="status" className="text-zinc-400">
                  {r.looking ? 'Looking now… The set will appear here.' : 'We couldn’t finish this now, so we’ll look again in the morning.'}
                </span>
              )}
              {r.status === 'nothing' && <span className="text-zinc-400">{r.message}</span>}
              {r.set && r.status === 'added' && <span className="text-emerald-400">Now in the collection: {r.set.title}</span>}
              {r.set && r.status === 'ready' && (
                <button
                  type="button"
                  onClick={() => onShow({ channelGroup: MY_SETS, channel: MY_SETS, set: r.set!.title })}
                  className="text-left font-medium text-indigo-300 underline"
                >
                  {r.set.title} ({r.set.songs.length} songs)
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
