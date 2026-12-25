'use client'

import { useCallback, useEffect, useImperativeHandle, forwardRef, useState, useMemo } from 'react'

type SetSong = {
  title: string
  artist: string
  album: string
  year: number
  note: string
  videoId?: string | null
}

type SetDef = {
  title: string
  description: string
  songs: SetSong[]
}

type SetListData = {
  category: string
  slug: string
  sets: SetDef[]
}

export type PlayableSong = { artist: string; title: string; videoId: string; note: string }

export type SetListHandle = {
  pickNextUnheard: () => PlayableSong | null
  hasSet: () => boolean
  markHeardByVideoId: (videoId: string) => void
  markFailed: (videoId: string) => void
}

/** Every channel in the mix gets an equal turn, however many songs it has. */
function pickFrom<T extends { channelSlug: string }>(songs: T[]): T | undefined {
  const slugs = [...new Set(songs.map(s => s.channelSlug))]
  const slug = slugs[Math.floor(Math.random() * slugs.length)]
  const own = songs.filter(s => s.channelSlug === slug)
  return own[Math.floor(Math.random() * own.length)]
}

function heardKey(slug: string) {
  return `earprint-heard-${slug}`
}

function getHeard(slug: string): Set<string> {
  try {
    const raw = localStorage.getItem(heardKey(slug))
    if (!raw) return new Set()
    return new Set(JSON.parse(raw))
  } catch { return new Set() }
}

function getHeardMulti(slugs: string[]): Set<string> {
  const all = new Set<string>()
  for (const slug of slugs) {
    for (const id of getHeard(slug)) all.add(id)
  }
  return all
}

export function markHeard(slug: string, videoId: string) {
  const heard = getHeard(slug)
  heard.add(videoId)
  localStorage.setItem(heardKey(slug), JSON.stringify([...heard]))
}


type ChannelData = SetListData & {
  allPlayable: (SetSong & { videoId: string; channelSlug: string })[]
}

export const SetList = forwardRef<SetListHandle, {
  channelNames: string[]
  onPlaySong: (song: PlayableSong) => void
  onAutoPlay?: (song: PlayableSong) => void
  shouldAutoPlay?: () => boolean
  hidden?: boolean
}>(function SetList({ channelNames, onPlaySong, onAutoPlay, shouldAutoPlay, hidden }, ref) {
  const [channels, setChannels] = useState<ChannelData[]>([])
  const [loading, setLoading] = useState(false)
  const [expandedSet, setExpandedSet] = useState<number | null>(0)
  const [heardSet, setHeardSet] = useState<Set<string>>(new Set())
  const [sessionSkips, setSessionSkips] = useState<Set<string>>(new Set())
  const [currentVideoId, setCurrentVideoId] = useState<string | null>(null)

  const allPlayable = useMemo(() =>
    channels.flatMap(ch => ch.allPlayable).filter(s => !sessionSkips.has(s.videoId)),
  [channels, sessionSkips])

  const slugs = useMemo(() => channels.map(ch => ch.slug), [channels])

  const channelNamesKey = channelNames.slice().sort().join('\0')

  useEffect(() => {
    if (channelNames.length === 0) { setChannels([]); return }
    let stale = false
    setLoading(true)

    Promise.all(
      channelNames.map(name =>
        fetch(`/api/set-list?channel=${encodeURIComponent(name)}`)
          .then(r => r.ok ? r.json() : null)
          .catch(() => null)
      )
    ).then(results => {
      if (stale) return
      const loaded: ChannelData[] = []
      for (const d of results) {
        if (!d?.slug) continue
        const playable = (d.sets as SetDef[]).flatMap((s: SetDef) =>
          s.songs
            .filter((song: SetSong) => song.videoId)
            .map(song => ({ ...song, videoId: song.videoId!, channelSlug: d.slug }))
        )
        loaded.push({ ...d, allPlayable: playable })
      }
      setChannels(loaded)
      setExpandedSet(0)
      const allSlugs = loaded.map(ch => ch.slug)
      const heard = getHeardMulti(allSlugs)
      setHeardSet(heard)

      if (onAutoPlay && loaded.length > 0 && (shouldAutoPlay?.() ?? true)) {
        const pool = loaded.flatMap(ch => ch.allPlayable)
        const unheard = pool.filter(s => !heard.has(s.videoId))
        const candidates = unheard.length > 0 ? unheard : pool
        const pick = pickFrom(candidates)
        if (pick) {
          markHeard(pick.channelSlug, pick.videoId)
          setHeardSet(prev => new Set([...prev, pick.videoId]))
          setCurrentVideoId(pick.videoId)
          console.info('[SET] auto-play:', pick.artist, '—', pick.title)
          onAutoPlay({ artist: pick.artist, title: pick.title, videoId: pick.videoId, note: pick.note })
        }
      }
    }).finally(() => { if (!stale) setLoading(false) })

    return () => { stale = true }
  }, [channelNamesKey])

  const playSong = useCallback((song: SetSong & { channelSlug?: string }) => {
    if (!song.videoId) return
    const slug = (song as { channelSlug?: string }).channelSlug || channels[0]?.slug
    if (slug) {
      markHeard(slug, song.videoId)
      setHeardSet(prev => new Set([...prev, song.videoId!]))
    }
    setCurrentVideoId(song.videoId)
    console.info('[SET] play:', song.artist, '—', song.title, 'videoId:', song.videoId)
    onPlaySong({ artist: song.artist, title: song.title, videoId: song.videoId, note: song.note })
  }, [onPlaySong, channels])

  const pickNextUnheard = useCallback((): PlayableSong | null => {
    if (channels.length === 0) return null
    const heard = getHeardMulti(slugs)
    const unheard = allPlayable.filter(s => !heard.has(s.videoId))
    if (unheard.length === 0) {
      for (const slug of slugs) localStorage.removeItem(heardKey(slug))
      setHeardSet(new Set())
      console.info('[SET] all songs heard, resetting deck for', slugs.join(', '))
      const pick = pickFrom(allPlayable)
      if (!pick) return null
      markHeard(pick.channelSlug, pick.videoId)
      setHeardSet(new Set([pick.videoId]))
      setCurrentVideoId(pick.videoId)
      return { artist: pick.artist, title: pick.title, videoId: pick.videoId, note: pick.note }
    }
    const pick = pickFrom(unheard)!
    markHeard(pick.channelSlug, pick.videoId)
    setHeardSet(prev => new Set([...prev, pick.videoId]))
    setCurrentVideoId(pick.videoId)
    return { artist: pick.artist, title: pick.title, videoId: pick.videoId, note: pick.note }
  }, [channels, slugs, allPlayable])

  const markHeardByVideoId = useCallback((videoId: string) => {
    const song = allPlayable.find(s => s.videoId === videoId)
    if (song) markHeard(song.channelSlug, videoId)
    setHeardSet(prev => new Set([...prev, videoId]))
  }, [allPlayable])

  const markFailedCb = useCallback((videoId: string) => {
    setSessionSkips(prev => new Set([...prev, videoId]))
    console.info('[SET] skipping for this session:', videoId)
  }, [])

  useImperativeHandle(ref, () => ({
    pickNextUnheard,
    hasSet: () => channels.length > 0 && allPlayable.length > 0,
    markHeardByVideoId,
    markFailed: markFailedCb,
  }), [pickNextUnheard, channels, allPlayable, markHeardByVideoId, markFailedCb])

  if (hidden) return null
  if (loading) return <p className="text-xs text-zinc-500 px-2 py-4">Loading set list…</p>
  if (channels.length === 0) return null

  const totalPlayable = allPlayable.length
  const heardCount = heardSet.size

  return (
    <div className="mt-4">
      {channels.map((ch, ci) => (
        <div key={ch.slug} className={ci > 0 ? 'mt-3' : ''}>
          <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2 px-1 flex items-center justify-between">
            <span>{ch.category}</span>
            <span className="text-zinc-500 normal-case tracking-normal">
              {ch.allPlayable.filter(s => heardSet.has(s.videoId)).length} / {ch.allPlayable.length}
            </span>
          </h3>
          {ch.sets.map((set, si) => {
            const globalSetIdx = channels.slice(0, ci).reduce((n, c) => n + c.sets.length, 0) + si
            const isOpen = expandedSet === globalSetIdx
            const playable = set.songs.filter(s => s.videoId)
            if (playable.length === 0) return null
            const setHeardCount = playable.filter(s => heardSet.has(s.videoId!)).length
            return (
              <div key={si} className="mb-2">
                <button
                  type="button"
                  onClick={() => setExpandedSet(isOpen ? null : globalSetIdx)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-zinc-800/60 hover:bg-zinc-700/60 transition-colors"
                >
                  <span className="text-sm font-medium text-zinc-200">{set.title}</span>
                  <span className="text-xs text-zinc-500 ml-2">({setHeardCount}/{playable.length})</span>
                  <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{set.description}</p>
                </button>
                {isOpen && (
                  <div className="mt-1 space-y-0.5">
                    {playable.map((song, i) => {
                      const isHeard = heardSet.has(song.videoId!)
                      const isPlaying = currentVideoId === song.videoId
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => playSong({ ...song, channelSlug: ch.slug } as SetSong & { channelSlug: string })}
                          className={`w-full text-left px-3 py-1.5 rounded flex items-start gap-2 transition-colors cursor-pointer ${
                            isPlaying ? 'bg-zinc-700/70' : 'hover:bg-zinc-700/50'
                          }`}
                        >
                          <span className={`text-xs w-5 shrink-0 text-right mt-0.5 ${isHeard ? 'text-zinc-700' : 'text-zinc-500'}`}>
                            {isPlaying ? '▶' : i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <span className={`text-sm ${isHeard ? 'text-zinc-500' : 'text-zinc-200'}`}>{song.artist}</span>
                            <span className={`text-sm ${isHeard ? 'text-zinc-600' : 'text-zinc-400'}`}> — {song.title}</span>
                            <p className="text-xs text-zinc-600 truncate">{song.note}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
      {channels.length > 1 && (
        <div className="mt-2 px-1 text-xs text-zinc-600">
          {heardCount} / {totalPlayable} heard across {channels.length} channels
        </div>
      )}
    </div>
  )
})
