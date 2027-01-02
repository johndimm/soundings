'use client'

import { FAVORITES_SET, getCachedBrowseCatalog, loadBrowseCatalog } from '@/app/lib/browseCatalog'
import { useT } from '@/app/components/Language'
import { markHeard, pickFrom, unheard } from '@/app/lib/heard'
import { fitsLimits, readFavorites, readLimits, useFavorites, useLimits, type Limited } from '@/app/lib/limits'
import { readMyChannels, songsOf, useMyChannels } from '@/app/lib/myChannels'
import { useCallback, useEffect, useImperativeHandle, forwardRef, useRef, useState, useMemo } from 'react'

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
  loved?: string
  moves?: string
  picture?: string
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
  /** The songs haven't arrived yet, so it isn't known whether there are any. */
  isLoading: () => boolean
  /** The song doesn't fit Views, though others here do. Undefined while that isn't known. */
  isOutside: (videoId: string) => boolean | undefined
  markHeardByVideoId: (videoId: string) => void
  markFailed: (videoId: string) => void
}

const SKIPPED_SETS_KEY = 'earprint-skipped-sets'

/** Titles of the sets the user has turned off, by channel slug. */
type SkippedSets = Record<string, string[]>

function readSkippedSets(): SkippedSets {
  try { return JSON.parse(localStorage.getItem(SKIPPED_SETS_KEY) ?? '{}') ?? {} } catch { return {} }
}

type PoolSong = SetSong & { videoId: string; channelSlug: string; channel: string; setTitle: string; /** Sets that are off don't count in a channel of their own. */ always?: boolean; settled?: boolean }
type ChannelData = SetListData & { allPlayable: PoolSong[]; own?: boolean }

/** The channel that plays from every other one. */
const ALL = 'All'

async function loadChannel(name: string): Promise<ChannelData | null> {
  const own = readMyChannels().find(c => c.name === name)
  if (own) {
    const songs = songsOf(own, await loadBrowseCatalog(), readFavorites())
      .filter(s => s.videoId)
      .map(s => ({ ...s, videoId: s.videoId!, year: Number(s.year) || 0, setTitle: s.set, always: true }))
    return { category: name, slug: own.id, sets: [], allPlayable: songs, own: true }
  }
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
  const chosen = songs.filter(s => s.always || !skipped[s.channelSlug]?.includes(s.setTitle))
  return chosen.length > 0 ? chosen : songs
}

/** Songs within the years and quality chosen in LimitsPanel. If none are, all of them count, rather than silence. */
function withinLimits<T extends Limited>(songs: T[]): T[] {
  const limits = readLimits()
  const favorites = readFavorites()
  const fitting = songs.filter(s => fitsLimits(s, limits, favorites))
  return fitting.length > 0 ? fitting : songs
}

/** Picks the songs of the chosen channels, and shows a folded list of their sets to turn on and off. */
export const SetList = forwardRef<SetListHandle, {
  channelNames: string[]
  /** Channels taken out of All. */
  leftOut: string[]
  onAutoPlay: (song: PlayableSong) => void
  /** Sets were ticked or unticked. */
  onChoose: () => void
  shouldAutoPlay: () => boolean
}>(function SetList({ channelNames, leftOut, onAutoPlay, onChoose, shouldAutoPlay }, ref) {
  const t = useT()
  const [channels, setChannels] = useState<ChannelData[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [sessionSkips, setSessionSkips] = useState<Set<string>>(new Set())
  const [skippedSets, setSkippedSets] = useState<SkippedSets>(readSkippedSets)
  const [open, setOpen] = useState(false)

  const allPlayable = useMemo(() =>
    channels.flatMap(ch => ch.allPlayable).filter(s => !sessionSkips.has(s.videoId) && !leftOut.includes(s.channel)),
  [channels, sessionSkips, leftOut])

  /** As it is when the songs have arrived. */
  const leftOutRef = useRef(leftOut)
  useEffect(() => { leftOutRef.current = leftOut }, [leftOut])

  const mine = useMyChannels()
  const favorites = useFavorites()
  const limits = useLimits()
  // One of their own loads again when its choices change, and Favorites with every heart.
  const own = JSON.stringify(mine.filter(c => channelNames.includes(c.name)).map(c => c.selection))
  const channelNamesKey = channelNames.slice().sort().join('\0') + (own === '[]' ? '' : own + (own.includes(FAVORITES_SET) ? [...favorites].join() : ''))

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
      setLoadedKey(channelNamesKey)

      if (loaded.length > 0 && shouldAutoPlay()) {
        const songs = loaded.flatMap(ch => ch.allPlayable).filter(s => !leftOutRef.current.includes(s.channel))
        const pick = pickFrom(unheard(withinLimits(inChosenSets(songs, readSkippedSets())), getCachedBrowseCatalog() ?? songs))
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
    const pick = pickFrom(unheard(pool, getCachedBrowseCatalog() ?? allPlayable))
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
    isLoading: () => loadedKey !== channelNamesKey,
    isOutside: videoId => {
      const song = allPlayable.find(s => s.videoId === videoId) ?? getCachedBrowseCatalog()?.find(s => s.videoId === videoId)
      if (!song) return undefined
      const fits = (s: Limited) => fitsLimits(s, readLimits(), readFavorites())
      return !fits(song) && allPlayable.some(fits)
    },
    markHeardByVideoId,
    markFailed,
  }), [loadedKey, channelNamesKey, pickNextUnheard, allPlayable, markHeardByVideoId, markFailed])

  const setSkipped = (slug: string, titles: string[]) => {
    const next = { ...skippedSets, [slug]: titles }
    setSkippedSets(next)
    onChoose()
    try { localStorage.setItem(SKIPPED_SETS_KEY, JSON.stringify(next)) } catch {}
  }

  // Hundreds of sets are too many to list; the ones left out in their own channels stay out.
  if (channelNames.includes(ALL)) return null

  const shown = channels.filter(ch => !ch.own).map(ch => ({
    ...ch,
    titles: [...new Set(ch.allPlayable.map(s => s.setTitle))],
    /** How many songs of a set fit Views, as on the channel buttons. */
    count: (title: string) => new Set(ch.allPlayable.filter(s => s.setTitle === title && fitsLimits(s, limits, favorites)).map(s => s.videoId)).size,
  })).filter(ch => ch.titles.length > 0)
  const total = shown.reduce((n, ch) => n + ch.titles.length, 0)
  if (total < 2) return null
  const on = shown.reduce((n, ch) => n + ch.titles.filter(t => !skippedSets[ch.slug]?.includes(t)).length, 0)

  return (
    <div data-guide="sets" className="rounded-2xl border border-zinc-800 bg-zinc-950 text-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex min-h-[36px] w-full items-center justify-between gap-2 px-[16px] py-1.5 text-left text-zinc-300"
      >
        <span>
          <span className="font-semibold">{t('Sets')}</span>{' '}
          <span className="text-zinc-400">
            {on === total ? t('all {n} playing', { n: total }) : on === 0 ? t('none ticked, so all are playing') : t('{some} of {all} playing', { some: on, all: total })}
          </span>
        </span>
        <span aria-hidden className="text-zinc-500">{open ? '▲' : '▼'}</span>
      </button>
      {open && shown.map(ch => {
        const skipped = skippedSets[ch.slug] ?? []
        return (
          <div key={ch.slug} role="group" aria-label={t('{channel} sets', { channel: t(ch.category) })} className="border-t border-zinc-800 px-[16px] py-2">
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="font-semibold">{t(ch.category)}</span>
              <span className="flex shrink-0">
                <button type="button" onClick={() => setSkipped(ch.slug, [])} className="min-h-[32px] px-2 hover:text-white">{t('All|sets')}</button>
                <button type="button" onClick={() => setSkipped(ch.slug, ch.titles)} className="min-h-[32px] px-2 hover:text-white">{t('None|sets')}</button>
              </span>
            </div>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {ch.titles.map(title => {
                const n = ch.count(title)
                return (
                <label key={title} className={`flex min-h-[32px] min-w-0 cursor-pointer items-center gap-2 ${n ? 'text-zinc-200' : 'text-zinc-500'}`}>
                  <input
                    type="checkbox"
                    checked={!skipped.includes(title)}
                    onChange={() => setSkipped(ch.slug, skipped.includes(title) ? skipped.filter(t => t !== title) : [...skipped, title])}
                    className="h-[18px] w-[18px] shrink-0 accent-indigo-600"
                  />
                  <span className="min-w-0">{title} <span className="text-xs tabular-nums text-zinc-400">{t.n(n)}</span></span>
                </label>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
})
