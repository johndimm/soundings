'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAsked } from '@/app/lib/ask'
import AppHeader from '@/app/components/AppHeader'
import FilterPanel from '@/app/components/filterpanel/FilterPanel'
import { MY_SETS, artistKey, getCachedBrowseCatalog, loadBrowseCatalog, refreshBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { clearLimits, describeLimits, fitsLimits, readFavorites, useLimits } from '@/app/lib/limits'
import { SONG_SHOWN, channelInPlayer, fitsChannelOn, songInPlayer } from '@/app/lib/inPlayer'
import LimitsPanel from '@/app/player/LimitsPanel'
import { useT } from '@/app/components/Language'
import AskForMusic from './AskForMusic'

const CHANNELS_STORAGE_KEY = 'earprint-channels'
const ACTIVE_CHANNEL_KEY = 'earprint-active-channel'
const SIDEBAR_WIDTH_KEY = 'earprint-browse-sidebar-width'

function ensureChannelExists(categoryName: string): string {
  try {
    const raw = localStorage.getItem(CHANNELS_STORAGE_KEY)
    const channels = raw ? JSON.parse(raw) : []
    const existing = channels.find(
      (c: { name?: string }) =>
        typeof c.name === 'string' && c.name.toLowerCase() === categoryName.toLowerCase(),
    )
    if (existing) return existing.id

    const id = `builtin-${categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
    const existingById = channels.find((c: { id?: string }) => c.id === id)
    if (existingById) return existingById.id

    channels.push({
      id,
      name: categoryName,
      isAutoNamed: false,
      cardHistory: [],
      sessionHistory: [],
      profile: '',
      currentCard: null,
      queue: [],
      createdAt: Date.now(),
      genres: [],
      genreText: '',
      timePeriod: '',
      notes: '',
      regions: [],
      artists: [],
      artistText: '',
      popularity: 50,
      discovery: 50,
      userCreated: false,
    })
    localStorage.setItem(CHANNELS_STORAGE_KEY, JSON.stringify(channels))
    return id
  } catch {
    return ''
  }
}

function switchToChannel(channelId: string) {
  try {
    localStorage.setItem(ACTIVE_CHANNEL_KEY, channelId)
  } catch {}
}

type Asked = { artist: string | null; channel: string | null; set: string | null }

/** What to tick on arrival: the artist, set or channel asked for (/browse?channel=Field+Recordings), otherwise the set of the song in the player, or just its channel. */
function selectionsFor(songs: FlatSong[], { artist, channel, set }: Asked): Partial<FlatSong> | undefined {
  const byArtist = artist && songs.find(s => artistKey(s.artist) === artistKey(artist))
  if (byArtist) return { artistName: byArtist.artistName }
  const inSet = set && songs.find(s => s.channel === channel && s.set === set)
  if (inSet) return { channelGroup: inSet.channelGroup, channel: inSet.channel, set: inSet.set }
  const whole = channel && songs.find(s => s.channel.toLowerCase() === channel.trim().toLowerCase())
  if (whole) return { channelGroup: whole.channelGroup, channel: whole.channel }
  const song = songInPlayer(songs)
  if (song) return { channelGroup: song.channelGroup, channel: song.channel, set: song.set }
  const on = channelInPlayer()
  const inChannel = songs.find(s => s.channel === on)
  return inChannel && { channelGroup: inChannel.channelGroup, channel: inChannel.channel }
}

function matching(songs: FlatSong[], sel: Partial<FlatSong> | undefined) {
  return sel ? songs.filter(s => Object.entries(sel).every(([k, v]) => s[k as keyof FlatSong] === v)) : songs
}

export default function BrowsePage() {
  const t = useT()
  const params = useAsked('/browse')
  const asked = { artist: params.get('artist'), channel: params.get('channel'), set: params.get('set') }
  const [allSongs, setAllSongs] = useState<FlatSong[]>(() => getCachedBrowseCatalog() ?? [])
  const [loading, setLoading] = useState(() => !getCachedBrowseCatalog())
  const [nowPlayingId, setNowPlayingId] = useState<string | null>(() => {
    try { return localStorage.getItem('earprint-now-playing-id') } catch { return null }
  })
  const [initialSelections, setInitialSelections] = useState(() => selectionsFor(allSongs, asked))
  const [filteredSongs, setFilteredSongs] = useState<FlatSong[]>(() => matching(allSongs, initialSelections))
  /** Counts up to rebuild the filters around a selection made outside them. */
  const [filtersVersion, setFiltersVersion] = useState(0)
  const [asking, setAsking] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(true)
  /** The controls for the limits, above the songs. */
  const [viewsOpen, setViewsOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  /** Keeps the filters as wide as they were, so that the controls stay under the mouse. */
  const [heldWidth, setHeldWidth] = useState<number | null>(null)
  const chosenLimits = useLimits()
  const limits = describeLimits(chosenLimits, t)
  const withinLimits = useMemo(() => {
    const favorites = readFavorites()
    // Sets someone asked for are always there.
    return allSongs.map(s => s.channel === MY_SETS || fitsLimits(s, chosenLimits, favorites))
  }, [allSongs, chosenLimits])
  const [sidebarWidth, setSidebarWidth] = useState<number | null>(() => {
    try { return parseInt(localStorage.getItem(SIDEBAR_WIDTH_KEY) || '') || null } catch { return null }
  })
  const draggingRef = useRef(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const playingRef = useRef<HTMLDivElement>(null)
  /** Where on the screen the mouse went down on a song. */
  const pressedAt = useRef({ x: 0, y: 0 })
  /** Whether someone has chosen something here; from then on the ticks are theirs. */
  const touchedRef = useRef(false)

  useEffect(() => {
    if (getCachedBrowseCatalog() === allSongs) return
    loadBrowseCatalog()
      .then(data => {
        setAllSongs(data)
        const sel = selectionsFor(data, asked)
        setFilteredSongs(matching(data, sel))
        setInitialSelections(sel)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const handler = (e: Event) => {
      const videoId = (e as CustomEvent).detail?.videoId as string | undefined
      setNowPlayingId(videoId ?? null)
    }
    window.addEventListener('earprint-now-playing', handler)
    return () => window.removeEventListener('earprint-now-playing', handler)
  }, [])

  // Opened before the player had a song from the chosen channel: show its set when it comes.
  useEffect(() => {
    if (!allSongs.length || initialSelections?.artistName || asked.set) return
    if (asked.channel && initialSelections?.channel?.toLowerCase() === asked.channel.trim().toLowerCase()) return
    if (initialSelections?.set && fitsChannelOn(initialSelections.channel!)) return
    const follow = () => {
      if (touchedRef.current || !songInPlayer(allSongs)) return
      const sel = selectionsFor(allSongs, asked)
      if (sel?.set === initialSelections?.set && sel?.channel === initialSelections?.channel) return
      setInitialSelections(sel)
      setFilteredSongs(matching(allSongs, sel))
      setFiltersVersion(v => v + 1)
    }
    follow()
    window.addEventListener(SONG_SHOWN, follow)
    return () => window.removeEventListener(SONG_SHOWN, follow)
  }, [allSongs, initialSelections])

  useEffect(() => {
    // Not from under someone who is choosing limits.
    if (!viewsOpen) playingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [nowPlayingId, filteredSongs, viewsOpen])

  const toggleViews = () => {
    if (!viewsOpen) listRef.current?.scrollTo({ top: 0 })
    setHeldWidth(viewsOpen ? null : sidebarRef.current?.offsetWidth ?? null)
    setViewsOpen(!viewsOpen)
  }

  const handleFilterChange = useCallback((filtered: FlatSong[]) => {
    setFilteredSongs(filtered)
  }, [])

  const show = useCallback(async (sel: Partial<FlatSong>) => {
    touchedRef.current = true
    let songs = allSongs
    if (!matching(songs, sel).length) {
      songs = await refreshBrowseCatalog().catch(() => allSongs)
      setAllSongs(songs)
    }
    setInitialSelections(sel)
    setFilteredSongs(matching(songs, sel))
    setFiltersVersion(v => v + 1)
  }, [allSongs])

  const playSong = useCallback(
    (song: FlatSong) => {
      if (!song.videoId) return
      touchedRef.current = true
      // My Sets isn't a channel the player can carry on with, so whichever one is on stays.
      const channelId = song.channel === MY_SETS ? '' : ensureChannelExists(song.channel)
      if (channelId) switchToChannel(channelId)

      const playable = filteredSongs.filter(s => s.videoId)
      const playlist = playable.map(s => ({
        videoId: s.videoId!,
        title: s.title,
        artist: s.artist,
        album: s.album,
        note: s.note,
        channel: s.channel,
        set: s.set,
      }))
      const startIndex = playable.indexOf(song)

      window.dispatchEvent(
        new CustomEvent('earprint-browse-play', {
          detail: { playlist, startIndex },
        }),
      )
    },
    [filteredSongs],
  )

  const onDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    draggingRef.current = true
    let lastW = 0
    const left = sidebarRef.current?.getBoundingClientRect().left ?? 0
    const onMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return
      lastW = Math.max(100, Math.min(500, ev.clientX - left))
      setSidebarWidth(lastW)
    }
    const onUp = () => {
      draggingRef.current = false
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      if (lastW) try { localStorage.setItem(SIDEBAR_WIDTH_KEY, String(lastW)) } catch {}
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-200 flex flex-col">
        <AppHeader />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-zinc-400 text-sm">{t('Loading…')}</p>
        </div>
      </div>
    )
  }

  const readyCount = filteredSongs.filter(s => s.videoId).length
  const totalCount = filteredSongs.length

  return (
    <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-200 flex flex-col">
      <AppHeader />
      <div className="max-w-[110rem] mx-auto flex flex-col sm:flex-row h-[calc(100dvh-var(--bar))] w-full min-h-0">
        {/* FilterPanel sidebar + drag handle */}
        <div className="fp_dark shrink-0 border-r border-zinc-800 bg-zinc-950 sm:w-[var(--sidebar-w)] sm:max-w-[45%] [scrollbar-gutter:stable] sm:overflow-y-auto"
          ref={sidebarRef}
          onClickCapture={() => { touchedRef.current = true }}
          onSubmitCapture={() => { touchedRef.current = true }}
          style={{ '--sidebar-w': sidebarWidth || heldWidth ? `${sidebarWidth || heldWidth}px` : 'max-content' } as React.CSSProperties}>
          <button
            type="button"
            onClick={() => setFiltersOpen(o => !o)}
            className="sm:hidden w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-400 bg-zinc-950 border-b border-zinc-800"
          >
            <span>{t('Filters')} {totalCount < allSongs.length ? t('({some} of {all})', { some: t.n(totalCount), all: t.n(allSongs.length) }) : ''}</span>
            <span>{filtersOpen ? '▲' : '▼'}</span>
          </button>
          <div className={`${filtersOpen ? 'max-h-[35dvh]' : 'max-h-0'} sm:max-h-none overflow-y-auto overflow-x-hidden transition-[max-height] duration-200 p-2 text-sm`}>
            {allSongs.length > 0 && (
              <FilterPanel
                key={filtersVersion}
                originalArray={allSongs}
                translate={t}
                only={withinLimits}
                callback={handleFilterChange}
                query=""
                searchFields={['title', 'artist', 'album', 'note']}
                filterFields={[
                  { title: 'Group', field: 'channelGroup', translated: true },
                  { title: 'Channel', field: 'channel', within: 'channelGroup', translated: true },
                  { title: 'Set', field: 'set', within: 'channel' },
                  { title: 'Artist', field: 'artistName' },
                ]}
                initialSelections={initialSelections as Record<string, string> | undefined}
              />
            )}
          </div>
        </div>

        {/* Drag handle */}
        <div
          onPointerDown={onDragStart}
          onDoubleClick={() => {
            setSidebarWidth(null)
            try { localStorage.removeItem(SIDEBAR_WIDTH_KEY) } catch {}
          }}
          className="hidden sm:flex w-1.5 touch-none cursor-col-resize items-center justify-center bg-zinc-900 hover:bg-indigo-800 active:bg-indigo-700 transition-colors shrink-0"
          title={t('Drag to resize, double-click to fit')}
        >
          <div className="w-0.5 h-8 rounded-full bg-zinc-700" />
        </div>

        {/* Song list */}
        <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-2 sm:px-4 py-1.5 sm:py-3 border-b border-zinc-800 bg-zinc-950 sticky top-0 z-10">
            {/* On a phone the chosen limits get a line of their own, under the count. */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-[0.625rem] sm:text-xs text-zinc-400">
                {t('{ready} ready / {all} total tracks', { ready: t.n(readyCount), all: t.n(totalCount) })}
              </span>
              <span className={`flex min-w-0 items-center gap-1 sm:max-w-[70%] ${limits && !viewsOpen ? 'max-sm:order-1 max-sm:basis-full' : ''}`}>
                <button
                  type="button"
                  aria-expanded={viewsOpen}
                  onClick={toggleViews}
                  title={t('Years, views and other limits, for Browse, Player and Map')}
                  className="min-w-0 rounded-2xl border border-indigo-700 px-3 py-1 text-left text-xs font-medium text-indigo-300 hover:bg-indigo-950"
                >
                  {t('Views')}{limits && !viewsOpen && <span className="font-normal text-amber-300"> {limits}</span>} <span aria-hidden>{viewsOpen ? '▲' : '▼'}</span>
                </button>
                {limits && !viewsOpen && (
                  <button type="button" onClick={clearLimits} className="min-h-[32px] shrink-0 px-2 text-xs text-zinc-300 underline hover:text-white">
                    {t('Clear')}
                  </button>
                )}
              </span>
              <button
                type="button"
                aria-expanded={asking}
                onClick={() => setAsking(a => !a)}
                className="shrink-0 rounded-2xl border border-indigo-700 px-3 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-950"
              >
                {t(asking ? 'Close' : 'Ask for music')}
              </button>
            </div>
            {asking && <AskForMusic songs={allSongs} onShow={show} />}
          </div>
          {viewsOpen && (
            <div className="max-w-[60rem] p-2 sm:px-4">
              <LimitsPanel channelNames="All" playingId={nowPlayingId ?? undefined} onClose={toggleViews} />
            </div>
          )}
          {totalCount === 0 && limits && (
            <p className="px-4 pt-6 text-sm text-zinc-400">
              {t('Nothing here fits {limits}.', { limits })}{' '}
              <button
                type="button"
                onClick={clearLimits}
                className="font-medium text-indigo-300 underline"
              >
                {t('Clear Views')}
              </button>
            </p>
          )}
          {totalCount === 0 && !limits && !asking && (            <p className="px-4 py-6 text-sm text-zinc-400">
              {t('Nothing here matches.')}{' '}
              <button type="button" onClick={() => setAsking(true)} className="font-medium text-indigo-300 underline">
                {t('Ask for it')}
              </button>{' '}
              {t('and we’ll look for it.')}
            </p>
          )}
          {/* As many columns as fit, in reading order: across, then down. */}
          <div className="song-list grid grid-cols-[repeat(auto-fill,minmax(min(100%,25rem),1fr))]">
            {filteredSongs.map((song, i) => {
              const available = Boolean(song.videoId)
              const isPlaying = available && song.videoId === nowPlayingId
              return (
                // Not a <button>: text inside one can't be selected to copy it.
                <div
                  key={i}
                  ref={isPlaying ? playingRef : undefined}
                  {...(available && {
                    role: 'button',
                    tabIndex: 0,
                    onPointerDown: (e: React.PointerEvent) => { pressedAt.current = { x: e.clientX, y: e.clientY } },
                    // A drag that selected some text ends in a click too.
                    onClick: (e: React.MouseEvent) => {
                      const dragged = Math.hypot(e.clientX - pressedAt.current.x, e.clientY - pressedAt.current.y) > 3
                      if (!dragged || window.getSelection()?.type !== 'Range') playSong(song)
                    },
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return
                      e.preventDefault()
                      playSong(song)
                    },
                  })}
                  className={`w-full text-left flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-1.5 sm:py-2 border-b border-b-zinc-900 transition-colors ${
                    isPlaying
                      ? 'bg-indigo-950 border-l-4 border-l-indigo-500'
                      : available
                        ? 'hover:bg-indigo-950 cursor-pointer'
                        : 'bg-zinc-950 cursor-default'
                  }`}
                >
                  {song.videoId ? (
                    <img
                      src={`https://img.youtube.com/vi/${song.videoId}/default.jpg`}
                      alt=""
                      loading="lazy"
                      className={`w-12 h-9 rounded object-cover shrink-0 ${isPlaying ? 'ring-2 ring-indigo-500' : ''}`}
                    />
                  ) : (
                    <div className="w-12 h-9 rounded bg-zinc-800 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      {isPlaying && <span className="text-indigo-300 text-xs font-bold shrink-0">▶</span>}
                      {/* Long titles wrap: the movement or variation is at the end. */}
                      <p className={`min-w-0 break-words text-xs sm:text-sm ${isPlaying ? 'text-indigo-300' : available ? 'text-zinc-400' : 'text-zinc-400'}`}>
                        <span className={isPlaying ? 'font-bold text-indigo-100' : available ? 'font-medium text-zinc-200' : 'text-zinc-400'}>
                          {song.artist}
                        </span>{' '}
                        — {song.title}
                      </p>
                      <span className="text-[0.625rem] sm:text-xs text-zinc-400 shrink-0 ml-auto tabular-nums">
                        {song.year}
                      </span>
                    </div>
                    <p className={`text-[0.625rem] sm:text-[0.6875rem] leading-snug break-words ${isPlaying ? 'text-indigo-300' : available ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      {t(song.channel)} · {song.set}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
