'use client'

import { loadBrowseCatalog } from '@/app/lib/browseCatalog'
import Link from 'next/link'
import { clearLimits, describeLimits, fitsLimits, readFavorites, readLimits, useFavorites, useLimits, type Limited } from '@/app/lib/limits'
import { useCallback, useEffect, useImperativeHandle, forwardRef, useState, useMemo } from 'react'

type SetSong = {
  title: string
  artist: string
  album: string
  year: number
  note: string
  videoId?: string | null
  honors?: string
  views?: string
  video?: string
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

export type PlayableSong = { artist: string; title: string; videoId: string; note: string; channel: string; setTitle: string }

export type SetListHandle = {
  pickNextUnheard: () => PlayableSong | null
  hasSet: () => boolean
  markHeardByVideoId: (videoId: string) => void
  markFailed: (videoId: string) => void
}

/** Every channel in the mix gets an equal turn, and so does every set in it, however many songs they have. */
function pickFrom<T extends { channelSlug: string; setTitle: string }>(songs: T[]): T | undefined {
  const any = <V,>(list: V[]) => list[Math.floor(Math.random() * list.length)]
  const slug = any([...new Set(songs.map(s => s.channelSlug))])
  const channel = songs.filter(s => s.channelSlug === slug)
  const set = any([...new Set(channel.map(s => s.setTitle))])
  return any(channel.filter(s => s.setTitle === set))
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


const SKIPPED_SETS_KEY = 'earprint-skipped-sets'

/** Titles of the sets the user has turned off, by channel slug. */
type SkippedSets = Record<string, string[]>

function readSkippedSets(): SkippedSets {
  try { return JSON.parse(localStorage.getItem(SKIPPED_SETS_KEY) ?? '{}') ?? {} } catch { return {} }
}

type PoolSong = SetSong & { videoId: string; channelSlug: string; channel: string; setTitle: string }
type ChannelData = SetListData & { allPlayable: PoolSong[] }

/** The channel that plays from every other one. */
const ALL = 'All'

async function loadChannel(name: string): Promise<ChannelData | null> {
  const r = await fetch(`/api/set-list?channel=${encodeURIComponent(name)}`)
  const d: SetListData | null = r.ok ? await r.json() : null
  if (!d?.slug) return null
  const allPlayable = d.sets.flatMap(set =>
    set.songs
      .filter(song => song.videoId)
      .map(song => ({ ...song, videoId: song.videoId!, channelSlug: d.slug, channel: d.category, setTitle: set.title }))
  )
  return { ...d, allPlayable }
}

async function loadEverything(): Promise<ChannelData[]> {
  const songs = (await loadBrowseCatalog())
    .filter(s => s.videoId)
    .map(s => ({ ...s, videoId: s.videoId!, year: Number(s.year) || 0, setTitle: s.set }))
  return [{ category: ALL, slug: 'all', sets: [], allPlayable: songs }]
}

/** Songs in the sets that are on. With every set off there would be silence, so then all of them count. */
function inChosenSets(songs: PoolSong[], skipped: SkippedSets): PoolSong[] {
  const chosen = songs.filter(s => !skipped[s.channelSlug]?.includes(s.setTitle))
  return chosen.length > 0 ? chosen : songs
}

/** Songs within the years and quality chosen in Browse. If none are, all of them count, rather than silence. */
function withinLimits<T extends Limited>(songs: T[]): T[] {
  const limits = readLimits()
  const favorites = readFavorites()
  const fitting = songs.filter(s => fitsLimits(s, limits, favorites))
  return fitting.length > 0 ? fitting : songs
}

/** Says what limits the random picks, so that a choice made in Browse is never a mystery here. */
function LimitsLine({ songs }: { songs: PoolSong[] }) {
  const limits = useLimits()
  const favorites = useFavorites()
  const chosen = describeLimits(limits)
  const all = new Set(songs.map(s => s.videoId)).size
  const fitting = new Set(songs.filter(s => fitsLimits(s, limits, favorites)).map(s => s.videoId)).size
  const buttonClass = 'min-h-[32px] shrink-0 content-center px-2 text-zinc-300 underline hover:text-white'
  return (
    <div
      data-guide="limits"
      className={`mb-2 flex min-h-[36px] flex-wrap items-center gap-x-2 rounded-2xl border px-[16px] py-1 text-sm ${
        chosen ? 'border-amber-500/70 bg-amber-950/30 text-amber-100' : 'border-zinc-800 bg-zinc-950 text-zinc-400'
      }`}
    >
      <span className="min-w-0 flex-1">
        {!chosen ? 'Any year, any quality' : (
          <>
            <span className="font-semibold">Only {chosen}</span>
            {all > 0 && (
              <span className="text-amber-200/80">
                {fitting > 0
                  ? ` (${fitting.toLocaleString()} of ${all.toLocaleString()} songs)`
                  : '. No song here fits, so all of them can play.'}
              </span>
            )}
          </>
        )}
      </span>
      <span className="flex shrink-0">
        <Link href="/browse?limits=1" className={buttonClass}>{chosen ? 'Change' : 'Limit'}</Link>
        {chosen && <button type="button" onClick={clearLimits} className={buttonClass}>Clear</button>}
      </span>
    </div>
  )
}

/** Picks the songs of the chosen channels, and shows a folded list of their sets to turn on and off. */
export const SetList = forwardRef<SetListHandle, {
  channelNames: string[]
  onAutoPlay: (song: PlayableSong) => void
  shouldAutoPlay: () => boolean
}>(function SetList({ channelNames, onAutoPlay, shouldAutoPlay }, ref) {
  const [channels, setChannels] = useState<ChannelData[]>([])
  const [sessionSkips, setSessionSkips] = useState<Set<string>>(new Set())
  const [skippedSets, setSkippedSets] = useState<SkippedSets>(readSkippedSets)
  const [open, setOpen] = useState(false)

  const allPlayable = useMemo(() =>
    channels.flatMap(ch => ch.allPlayable).filter(s => !sessionSkips.has(s.videoId)),
  [channels, sessionSkips])

  const channelNamesKey = channelNames.slice().sort().join('\0')

  useEffect(() => {
    if (channelNames.length === 0) { setChannels([]); return }
    let stale = false

    const load = channelNames.includes(ALL)
      ? loadEverything().catch(() => [])
      : Promise.all(channelNames.map(name => loadChannel(name).catch(() => null)))
    load.then(results => {
      if (stale) return
      const loaded = results.filter(d => d !== null)
      setChannels(loaded)

      if (loaded.length > 0 && shouldAutoPlay()) {
        const heard = getHeardMulti([...new Set(loaded.flatMap(ch => ch.allPlayable.map(s => s.channelSlug)))])
        const pool = withinLimits(inChosenSets(loaded.flatMap(ch => ch.allPlayable), readSkippedSets()))
        const unheard = pool.filter(s => !heard.has(s.videoId))
        const pick = pickFrom(unheard.length > 0 ? unheard : pool)
        if (pick) {
          markHeard(pick.channelSlug, pick.videoId)
          console.info('[SET] auto-play:', pick.artist, '—', pick.title)
          onAutoPlay({ artist: pick.artist, title: pick.title, videoId: pick.videoId, note: pick.note, channel: pick.channel, setTitle: pick.setTitle })
        }
      }
    })

    return () => { stale = true }
  }, [channelNamesKey])

  const pickNextUnheard = useCallback((): PlayableSong | null => {
    const pool = withinLimits(inChosenSets(allPlayable, skippedSets))
    const slugs = [...new Set(pool.map(s => s.channelSlug))]
    const heard = getHeardMulti(slugs)
    let candidates = pool.filter(s => !heard.has(s.videoId))
    if (candidates.length === 0) {
      // Only these start over: what was heard outside the limits stays heard.
      const again = new Set(pool.map(s => s.videoId))
      for (const slug of slugs) {
        localStorage.setItem(heardKey(slug), JSON.stringify([...getHeard(slug)].filter(id => !again.has(id))))
      }
      console.info('[SET] all songs heard, resetting deck for', slugs.join(', '))
      candidates = pool
    }
    const pick = pickFrom(candidates)
    if (!pick) return null
    markHeard(pick.channelSlug, pick.videoId)
    return { artist: pick.artist, title: pick.title, videoId: pick.videoId, note: pick.note, channel: pick.channel, setTitle: pick.setTitle }
  }, [allPlayable, skippedSets])

  const markHeardByVideoId = useCallback((videoId: string) => {
    const song = allPlayable.find(s => s.videoId === videoId)
    if (song) markHeard(song.channelSlug, videoId)
  }, [allPlayable])

  const markFailed = useCallback((videoId: string) => {
    setSessionSkips(prev => new Set([...prev, videoId]))
    console.info('[SET] skipping for this session:', videoId)
  }, [])

  useImperativeHandle(ref, () => ({
    pickNextUnheard,
    hasSet: () => allPlayable.length > 0,
    markHeardByVideoId,
    markFailed,
  }), [pickNextUnheard, allPlayable, markHeardByVideoId, markFailed])

  const setSkipped = (slug: string, titles: string[]) => {
    const next = { ...skippedSets, [slug]: titles }
    setSkippedSets(next)
    try { localStorage.setItem(SKIPPED_SETS_KEY, JSON.stringify(next)) } catch {}
  }

  // Hundreds of sets are too many to list; the ones left out in their own channels stay out.
  const limitsLine = <LimitsLine songs={inChosenSets(channels.flatMap(ch => ch.allPlayable), skippedSets)} />
  if (channelNames.includes(ALL)) return limitsLine

  const shown = channels.map(ch => ({
    ...ch,
    titles: [...new Set(ch.allPlayable.map(s => s.setTitle))],
  })).filter(ch => ch.titles.length > 0)
  const total = shown.reduce((n, ch) => n + ch.titles.length, 0)
  if (total < 2) return limitsLine
  const on = shown.reduce((n, ch) => n + ch.titles.filter(t => !skippedSets[ch.slug]?.includes(t)).length, 0)

  return (
    <>
    {limitsLine}
    <div data-guide="sets" className="rounded-2xl border border-zinc-800 bg-zinc-950 text-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex min-h-[36px] w-full items-center justify-between gap-2 px-[16px] py-1.5 text-left text-zinc-300"
      >
        <span>
          <span className="font-semibold">Sets</span>{' '}
          <span className="text-zinc-400">
            {on === total ? `all ${total} playing` : on === 0 ? 'none ticked, so all are playing' : `${on} of ${total} playing`}
          </span>
        </span>
        <span aria-hidden className="text-zinc-500">{open ? '▲' : '▼'}</span>
      </button>
      {open && shown.map(ch => {
        const skipped = skippedSets[ch.slug] ?? []
        return (
          <div key={ch.slug} role="group" aria-label={`${ch.category} sets`} className="border-t border-zinc-800 px-[16px] py-2">
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="font-semibold">{ch.category}</span>
              <span className="flex shrink-0">
                <button type="button" onClick={() => setSkipped(ch.slug, [])} className="min-h-[32px] px-2 hover:text-white">All</button>
                <button type="button" onClick={() => setSkipped(ch.slug, ch.titles)} className="min-h-[32px] px-2 hover:text-white">None</button>
              </span>
            </div>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {ch.titles.map(title => (
                <label key={title} className="flex min-h-[32px] min-w-0 cursor-pointer items-center gap-2 text-zinc-200">
                  <input
                    type="checkbox"
                    checked={!skipped.includes(title)}
                    onChange={() => setSkipped(ch.slug, skipped.includes(title) ? skipped.filter(t => t !== title) : [...skipped, title])}
                    className="h-[18px] w-[18px] shrink-0 accent-indigo-600"
                  />
                  <span className="min-w-0">{title}</span>
                </label>
              ))}
            </div>
          </div>
        )
      })}
    </div>
    </>
  )
})
