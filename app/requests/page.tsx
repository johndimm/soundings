'use client'

import { useEffect, useState } from 'react'
import { MY_SETS } from '@/app/lib/browseCatalog'
import AppHeader from '@/app/components/AppHeader'
import type { MusicRequest } from '@/app/lib/musicRequests'

/** Same password, same tab storage as the failed tracks report. */
const PASSWORD_KEY = 'earprint-log-password'

const when = (t: number) =>
  new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

type Groups = Record<string, string[]>
type Decide = (body: { decision: 'add' | 'decline' | null; channel?: string; group?: string; leaveOut?: string[] }) => Promise<void>

function ReadySet({ request, groups, decide }: { request: MusicRequest; groups: Groups; decide: Decide }) {
  const set = request.set!
  const known = Object.values(groups).flat()
  const [leaveOut, setLeaveOut] = useState<string[]>(request.leaveOut ?? [])
  const [channel, setChannel] = useState(request.channel ?? '')
  const [group, setGroup] = useState(request.group ?? Object.keys(groups)[0] ?? '')
  const isNew = !known.some(c => c.toLowerCase() === channel.trim().toLowerCase())
  const kept = set.songs.filter(s => !leaveOut.includes(s.videoId!))

  const play = (startIndex: number) =>
    window.dispatchEvent(new CustomEvent('earprint-browse-play', {
      detail: {
        playlist: set.songs.map(s => ({ videoId: s.videoId, title: s.title, artist: s.artist, album: s.album, note: s.note, channel: MY_SETS })),
        startIndex,
      },
    }))

  return (
    <div className="mt-2 space-y-3">
      <div>
        <h3 className="font-semibold">{set.title}</h3>
        <p className="text-zinc-300">{set.description}</p>
      </div>
      <ol className="divide-y divide-zinc-800 border-y border-zinc-800">
        {set.songs.map((s, i) => (
          <li key={s.videoId} className="flex items-start gap-2 py-1.5">
            <input
              type="checkbox"
              checked={!leaveOut.includes(s.videoId!)}
              disabled={Boolean(request.decision)}
              onChange={e => setLeaveOut(l => (e.target.checked ? l.filter(id => id !== s.videoId) : [...l, s.videoId!]))}
              aria-label={`Keep ${s.title}`}
              className="mt-1"
            />
            <button type="button" onClick={() => play(i)} className="min-w-0 flex-1 text-left hover:text-indigo-300" title="Play from here">
              <span className="font-medium">{s.artist}</span> — {s.title}
              {s.year ? <span className="text-zinc-400"> {s.year}</span> : null}
            </button>
            <a href={`https://www.youtube.com/watch?v=${s.videoId}`} target="_blank" rel="noopener noreferrer" className="shrink-0 text-zinc-400 underline">
              YouTube
            </a>
          </li>
        ))}
      </ol>
      {request.decision ? (
        <p>
          {request.decision === 'add' ? `Will be added to ${request.channel} by the next morning job. ` : 'Not added. The person who asked still has it. '}
          <button type="button" onClick={() => void decide({ decision: null })} className="text-indigo-300 underline">Change</button>
        </p>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={e => {
            e.preventDefault()
            void decide({ decision: 'add', channel, group, leaveOut })
          }}
        >
          <label className="flex flex-col gap-1">
            Channel (pick one or type a new name)
            <input
              list="channel-names"
              required
              maxLength={40}
              value={channel}
              onChange={e => setChannel(e.target.value)}
              className="rounded border border-zinc-600 px-2 py-1 text-base"
            />
          </label>
          {isNew && (
            <label className="flex flex-col gap-1">
              Group for the new channel
              <select value={group} onChange={e => setGroup(e.target.value)} className="rounded border border-zinc-600 px-2 py-1 text-base">
                {Object.keys(groups).map(g => <option key={g}>{g}</option>)}
              </select>
            </label>
          )}
          <button type="submit" disabled={!kept.length} className="rounded bg-indigo-600 px-3 py-1.5 font-medium text-white disabled:bg-zinc-700 disabled:text-zinc-400">
            Add {kept.length} {kept.length === 1 ? 'song' : 'songs'}
          </button>
          <button type="button" onClick={() => void decide({ decision: 'decline' })} className="rounded border border-zinc-600 px-3 py-1.5">
            No thanks
          </button>
        </form>
      )}
    </div>
  )
}

export default function RequestsPage() {
  const [password, setPassword] = useState('')
  const [requests, setRequests] = useState<MusicRequest[] | null>(null)
  const [groups, setGroups] = useState<Groups | null>(null)
  const [locked, setLocked] = useState<'ask' | 'wrong' | null>(null)
  const [error, setError] = useState('')

  const headers = (pw: string) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${encodeURIComponent(pw)}` })

  const load = async (pw: string) => {
    setError('')
    try {
      const [r, g] = await Promise.all([fetch('/api/requests', { headers: headers(pw) }), fetch('/api/channel-groups')])
      if (r.status === 401) {
        sessionStorage.removeItem(PASSWORD_KEY)
        setLocked('wrong')
        return
      }
      if (!r.ok || !g.ok) throw new Error()
      setGroups(await g.json())
      setRequests(await r.json())
      setPassword(pw)
      setLocked(null)
      sessionStorage.setItem(PASSWORD_KEY, pw)
    } catch {
      setError('The requests could not be loaded.')
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(PASSWORD_KEY)
    if (saved) void load(saved)
    else setLocked('ask')
  }, [])

  const decide = async (id: string, body: object) => {
    setError('')
    const r = await fetch('/api/requests', { method: 'PATCH', headers: headers(password), body: JSON.stringify({ id, ...body }) }).catch(() => null)
    const answer = await r?.json().catch(() => null)
    if (!r?.ok) setError(answer?.error ?? 'That could not be saved.')
    else setRequests(rs => rs!.map(x => (x.id === id ? answer : x)))
  }

  const sections: [string, MusicRequest[]][] = [
    ['For you to decide', requests?.filter(r => r.status === 'ready' && !r.decision) ?? []],
    ['Waiting', requests?.filter(r => r.status === 'waiting') ?? []],
    ['Decided', requests?.filter(r => r.status === 'ready' && r.decision) ?? []],
    ['Added', requests?.filter(r => r.status === 'added') ?? []],
    ['Nothing found', requests?.filter(r => r.status === 'nothing') ?? []],
  ]

  return (
    <div className="flex min-h-screen scheme-dark flex-col bg-zinc-950 text-sm text-zinc-200">
      <AppHeader />
      <main className="mx-auto w-full max-w-[800px] space-y-6 p-4">
        <h1 className="text-xl font-semibold">Music requests</h1>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        {!requests && !error && !locked && <p className="text-zinc-400">Loading…</p>}
        {locked && (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={e => {
              e.preventDefault()
              void load(String(new FormData(e.currentTarget).get('password') ?? ''))
            }}
          >
            <label htmlFor="requests-password">Password</label>
            <input
              id="requests-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="rounded border border-zinc-600 px-2 py-1 text-base"
            />
            <button type="submit" className="rounded bg-zinc-200 px-3 py-1.5 text-zinc-900">Open requests</button>
            {locked === 'wrong' && <p className="w-full text-red-400" role="alert">That password didn’t work.</p>}
          </form>
        )}
        {requests && groups && (
          <>
            <datalist id="channel-names">{Object.values(groups).flat().map(c => <option key={c} value={c} />)}</datalist>
            {requests.length === 0 && <p>Nobody has asked for anything yet.</p>}
            {sections.filter(([, list]) => list.length > 0).map(([title, list]) => (
              <section key={title}>
                <h2 className="font-semibold">{title} ({list.length})</h2>
                <ul className="divide-y divide-zinc-700">
                  {list.map(r => (
                    <li key={r.id} className="py-3">
                      <p>
                        “{r.text}” <span className="text-zinc-400">{when(r.t)} · device {r.device}</span>
                      </p>
                      {r.status === 'nothing' && <p className="text-zinc-300">{r.message}</p>}
                      {r.status === 'added' && <p className="text-emerald-400">{r.set?.title}, in {r.channel}</p>}
                      {r.status === 'ready' && <ReadySet request={r} groups={groups} decide={body => decide(r.id, body)} />}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  )
}
