'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAsked } from '@/app/lib/ask'
import AppHeader from '@/app/components/AppHeader'
import FilterPanel from '@/app/components/filterpanel/FilterPanel'
import { FAVORITES_SET, MY_SETS, artistKey, favoritesAsSet, getCachedBrowseCatalog, loadBrowseCatalog, refreshBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { CHANNEL_CHOSEN, clearLimits, describeLimits, fitsLimits, readFavorites, useFavorites, useLimits, type Limits } from '@/app/lib/limits'
import { SONG_SHOWN, channelInPlayer, fitsChannelOn, songInPlayer } from '@/app/lib/inPlayer'
import Heart from '@/app/components/Heart'
import ViewsLine from '@/app/player/ViewsLine'
import { useT } from '@/app/components/Language'
import { BROWSE_FIELDS, FAVORITES_ID, SEARCH_FIELDS, isEmpty, ownViews, readMyChannels, songsIn, useMyChannels, withoutCopies, type MyChannel, type Selection } from '@/app/lib/myChannels'
import MyChannels from './MyChannels'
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

const FILTERS = {
  channelGroup: { title: 'Group', translated: true, first: MY_SETS },
  channel: { title: 'Channel', translated: true, first: MY_SETS },
  set: { title: 'Set', first: FAVORITES_SET },
  artistName: { title: 'Artist' },
}

type Asked = { artist: string | null; channel: string | null; set: string | null }

/** What to tick on arrival: the artist, set or channel asked for (/browse?channel=Field+Recordings), otherwise the set of the song in the player, or just its channel. */
function selectionsFor(songs: FlatSong[], { artist, channel, set }: Asked): Partial<FlatSong> | undefined {
  const byArtist = artist && songs.find(s => artistKey(s.artist) === artistKey(artist))
  if (byArtist) return { artistName: byArtist.artistName }
  const inSet = set && songs.find(s => (s.channel === channel || s.channelGroup === channel) && s.set === set)
  if (inSet) return { channelGroup: inSet.channelGroup, channel: inSet.channel, set: inSet.set }
  const whole = channel && songs.find(s => s.channel.toLowerCase() === channel.trim().toLowerCase())
  if (whole) return { channelGroup: whole.channelGroup, channel: whole.channel }
  // Field Recordings was a channel once, and links to it are still around.
  const group = channel && songs.find(s => s.channelGroup.toLowerCase() === channel.trim().toLowerCase())
  if (group) return { channelGroup: group.channelGroup }
  const song = songInPlayer(songs)
  if (song) return { channelGroup: song.channelGroup, channel: song.channel, set: song.set }
  const on = channelInPlayer()
  const inChannel = songs.find(s => s.channel === on)
  return inChannel && { channelGroup: inChannel.channelGroup, channel: inChannel.channel }
}

/** What is in the filters, and which of their own channels is open. */
type Chosen = { selection: Selection; openId: string | null; own: Limits | null }

const channelsOn = () => localStorage.getItem('earprint-channels-on')
/** What someone chose here before going to another page, and the channels that were on in the player then. */
let left: (Chosen & { channels: string | null }) | null = null

/**
 * What to open with, unless something else was asked for: what they chose here last, as long as the song in the player
 * is in it or the channels are still the same; otherwise their own channel that is on in the player, to look at or change.
 */
function chosenBefore({ artist, channel, set }: Asked, songs: FlatSong[]): Chosen | null {
  if (artist || channel || set || !songs.length) return null
  try {
    const mine = readMyChannels()
    if (left) {
      const song = songInPlayer(songs)
      if (left.channels === channelsOn() || (song && songsIn(left.selection, songs, readFavorites()).some(s => s.videoId === song.videoId))) {
        return { ...left, openId: mine.some(c => c.id === left?.openId) ? left.openId : null }
      }
      left = null
    }
    const on = mine.find(c => c.id === localStorage.getItem(ACTIVE_CHANNEL_KEY))
    return on ? { selection: on.selection, openId: on.id, own: ownViews(on) } : null
  } catch {
    return null
  }
}

function matching(songs: FlatSong[], sel: Partial<FlatSong> | undefined) {
  return sel ? songs.filter(s => Object.entries(sel).every(([k, v]) => s[k as keyof FlatSong] === v)) : songs
}

/** One song. It is drawn again only when something about it changes: the list can have thousands. */
const SongRow = memo(function SongRow({ song, isPlaying, isFavorite, playingRef, onPlay, onHeart }: {
  song: FlatSong
  isPlaying: boolean
  isFavorite: boolean
  playingRef: React.RefObject<HTMLDivElement | null>
  onPlay: (song: FlatSong) => void
  onHeart: () => void
}) {
  const t = useT()
  /** Where on the screen the mouse went down. */
  const pressedAt = useRef({ x: 0, y: 0 })
  const available = Boolean(song.videoId)
  return (
    // Not a <button>: text inside one can't be selected to copy it.
    <div
      ref={isPlaying ? playingRef : undefined}
      {...(available && {
        role: 'button',
        tabIndex: 0,
        onPointerDown: (e: React.PointerEvent) => { pressedAt.current = { x: e.clientX, y: e.clientY } },
        // A drag that selected some text ends in a click too.
        onClick: (e: React.MouseEvent) => {
          const dragged = Math.hypot(e.clientX - pressedAt.current.x, e.clientY - pressedAt.current.y) > 3
          if (!dragged || window.getSelection()?.type !== 'Range') onPlay(song)
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
          e.preventDefault()
          onPlay(song)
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
          {t(song.channel)} · {song.set === FAVORITES_SET ? t(FAVORITES_SET) : song.set}
        </p>
      </div>
      {song.videoId && (
        <Heart
          videoId={song.videoId}
          on={isFavorite}
          onToggle={onHeart}
          className={`-my-1 size-[36px] rounded-lg text-lg hover:bg-zinc-800 ${isFavorite ? 'text-rose-400' : 'text-zinc-500 hover:text-zinc-200'}`}
        />
      )}
    </div>
  )
})

export default function BrowsePage() {
  const t = useT()
  const params = useAsked('/browse')
  const asked = { artist: params.get('artist'), channel: params.get('channel'), set: params.get('set') }
  const [collection, setCollection] = useState<FlatSong[]>(() => getCachedBrowseCatalog() ?? [])
  const favorites = useFavorites()
  // At the end, so that in any other list the songs stay where they are when one is added.
  const allSongs = useMemo(() => [...collection, ...favoritesAsSet(collection, favorites)], [collection, favorites])
  const [start] = useState(() => chosenBefore(asked, collection))
  /** What was brought back into the filters: one of their own channels, or what they chose here before. */
  const [opened, setOpened] = useState<Selection | null>(start && start.selection)
  const [openId, setOpenId] = useState<string | null>(start && start.openId)
  /** What is ticked in the filters, by field. */
  const [ticked, setTicked] = useState<Record<string, string[]>>({})
  const [search, setSearch] = useState(opened?.search ?? '')
  const limitsNow = useLimits()
  /** The Views of the open channel, if it has its own. The ones chosen for everything stay as they are. */
  const [own, setOwn] = useState<Limits | null>(start && start.own)
  const chosenLimits = own ?? limitsNow
  const selection = useMemo<Selection>(() => ({ ticks: ticked, search }), [ticked, search])
  const myChannels = useMyChannels()
  const router = useRouter()
  const [loading, setLoading] = useState(() => !getCachedBrowseCatalog())
  const [nowPlayingId, setNowPlayingId] = useState<string | null>(() => {
    try { return localStorage.getItem('earprint-now-playing-id') } catch { return null }
  })
  const [initialSelections, setInitialSelections] = useState(() => (opened ? undefined : selectionsFor(allSongs, asked)))
  const [filteredSongs, setFilteredSongs] = useState<FlatSong[]>(() => (opened ? songsIn(opened, collection, favorites) : matching(allSongs, initialSelections)))
  /** Counts up to rebuild the filters around a selection made outside them. */
  const [filtersVersion, setFiltersVersion] = useState(0)
  const [asking, setAsking] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(true)
  const limits = describeLimits(chosenLimits, t)
  const withinLimits = useMemo(() => {
    // Sets someone asked for and favorites are always there.
    return allSongs.map(s => s.channel === MY_SETS || fitsLimits(s, chosenLimits, favorites))
  }, [allSongs, chosenLimits, favorites])
  const [sidebarWidth, setSidebarWidth] = useState<number | null>(() => {
    try { return parseInt(localStorage.getItem(SIDEBAR_WIDTH_KEY) || '') || null } catch { return null }
  })
  const draggingRef = useRef(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const playingRef = useRef<HTMLDivElement>(null)
  /** Whether someone has chosen something here; from then on the ticks are theirs. */
  const touchedRef = useRef(false)

  /** Whether the ticks or the search are someone's choice, to keep for when they come back. */
  const choseRef = useRef(start !== null)
  const openWith = ({ selection, openId, own }: Chosen, songs: FlatSong[]) => {
    touchedRef.current = true
    setFilteredSongs(songsIn(selection, songs, readFavorites()))
    setInitialSelections(undefined)
    setOpened(selection)
    setOpenId(openId)
    setSearch(selection.search)
    setOwn(own)
    setFiltersVersion(v => v + 1)
  }
  const open = (channel: MyChannel) => openWith({ selection: channel.selection, openId: channel.id, own: ownViews(channel) }, collection)

  const chosenRef = useRef<Chosen | null>(null)
  useEffect(() => { chosenRef.current = { selection, openId, own } })
  useEffect(() => () => {
    const chosen = chosenRef.current
    if (choseRef.current) left = chosen && !isEmpty(chosen.selection) ? { ...chosen, channels: channelsOn() } : null
  }, [])

  useEffect(() => {
    if (getCachedBrowseCatalog() === collection) return
    loadBrowseCatalog()
      .then(loaded => {
        setCollection(loaded)
        const before = chosenBefore(asked, loaded)
        if (before) {
          openWith(before, loaded)
          return
        }
        const data = [...loaded, ...favoritesAsSet(loaded, readFavorites())]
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
    if (!allSongs.length || opened || initialSelections?.artistName || asked.set) return
    if (asked.channel && [initialSelections?.channel, initialSelections?.channelGroup].some(c => c?.toLowerCase() === asked.channel!.trim().toLowerCase())) return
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
  }, [allSongs, initialSelections, opened])

  /** A heart was clicked: the list stays where it is. */
  const heartedRef = useRef(false)
  useEffect(() => {
    if (heartedRef.current) {
      heartedRef.current = false
      return
    }
    playingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [nowPlayingId, filteredSongs])

  const favoritesTicked = [ticked.channelGroup, ticked.channel, ticked.set].some(v => v?.includes(MY_SETS) || v?.includes(FAVORITES_SET))
  const shownSongs = useMemo(
    () => withoutCopies(favoritesTicked ? filteredSongs : filteredSongs.filter(s => s.channelSlug !== 'favorites')),
    [filteredSongs, favoritesTicked])

  const handleFilterChange = useCallback((filtered: FlatSong[]) => {
    setFilteredSongs(filtered)
  }, [])

  const show = useCallback(async (sel: Partial<FlatSong>) => {
    touchedRef.current = choseRef.current = true
    let songs = allSongs
    if (!matching(songs, sel).length) {
      songs = await refreshBrowseCatalog().catch(() => collection)
      setCollection(songs)
    }
    setInitialSelections(sel)
    setFilteredSongs(matching(songs, sel))
    setOpened(null)
    setOpenId(null)
    setOwn(null)
    setSearch('')
    setFiltersVersion(v => v + 1)
  }, [allSongs, collection])

  const playSong = useCallback(
    (song: FlatSong) => {
      if (!song.videoId) return
      touchedRef.current = true
      // Mine isn't a channel the player can carry on with, so whichever one is on stays.
      const channelId = song.channel === MY_SETS ? '' : ensureChannelExists(song.channel)
      if (channelId) switchToChannel(channelId)

      const playable = shownSongs.filter(s => s.videoId)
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
    [shownSongs],
  )

  /** Always the same function, so that the rows aren't drawn again with every other list. */
  const playSongRef = useRef(playSong)
  useEffect(() => { playSongRef.current = playSong }, [playSong])
  const play = useCallback((song: FlatSong) => playSongRef.current(song), [])
  const keepPlace = useCallback(() => {
    heartedRef.current = true
    touchedRef.current = true
  }, [])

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

  const openName = myChannels.find(c => c.id === openId)?.name
  const readyCount = shownSongs.filter(s => s.videoId).length
  const totalCount = shownSongs.length

  return (
    <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-200 flex flex-col">
      <AppHeader />
      <div className="max-w-[110rem] mx-auto flex flex-col sm:flex-row h-[calc(100dvh-var(--bar))] w-full min-h-0">
        {/* FilterPanel sidebar + drag handle */}
        <div className="fp_dark shrink-0 border-r border-zinc-800 bg-zinc-950 sm:w-[var(--sidebar-w)] sm:max-w-[45%] [scrollbar-gutter:stable] sm:overflow-y-auto"
          ref={sidebarRef}
          onClickCapture={() => { touchedRef.current = choseRef.current = true }}
          onSubmitCapture={() => { touchedRef.current = choseRef.current = true }}
          style={{ '--sidebar-w': sidebarWidth ? `${sidebarWidth}px` : 'max-content' } as React.CSSProperties}>
          <button
            type="button"
            onClick={() => setFiltersOpen(o => !o)}
            className="sm:hidden w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-zinc-400 bg-zinc-950 border-b border-zinc-800"
          >
            <span>{t('Filters')} {totalCount < collection.length ? t('({some} of {all})', { some: t.n(totalCount), all: t.n(collection.length) }) : ''}</span>
            <span>{filtersOpen ? '▲' : '▼'}</span>
          </button>
          <div className={`${filtersOpen ? 'max-h-[35dvh]' : 'max-h-0'} sm:max-h-none overflow-y-auto overflow-x-hidden transition-[max-height] duration-200 p-2 text-sm`}>
            <MyChannels
              channels={myChannels}
              selection={selection}
              openId={openId}
              catalog={collection}
              onOpen={channel => (channel.id === openId ? show({}) : open(channel))}
              own={own}
              onOwn={setOwn}
              onSaved={(id, views) => {
                setOpenId(id)
                setOwn(views)
              }}
              onDeleted={() => {
                setOpenId(null)
                setOwn(null)
              }}
              onPlay={id => {
                window.dispatchEvent(new CustomEvent(CHANNEL_CHOSEN, { detail: id }))
                router.push('/player')
              }}
            />
            {allSongs.length > 0 && (
              <FilterPanel
                key={filtersVersion}
                originalArray={allSongs}
                translate={t}
                only={withinLimits}
                callback={handleFilterChange}
                query={opened?.search ?? ''}
                searchFields={[...SEARCH_FIELDS]}
                onSearch={setSearch}
                // One of their own stays open, to choose again for it.
                onClear={() => setOpenId(id => (id === FAVORITES_ID ? null : id))}
                filterFields={BROWSE_FIELDS.map(f => ({
                  ...f, ...FILTERS[f.field],
                  onChoose: (values: string[]) => setTicked(now => ({ ...now, [f.field]: values })),
                }))}
                initialSelections={opened?.ticks ?? (initialSelections as Record<string, string> | undefined)}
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
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-2 sm:px-4 py-1.5 sm:py-3 border-b border-zinc-800 bg-zinc-950 sticky top-0 z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto text-[0.625rem] sm:text-xs text-zinc-400">
                {t('{ready} ready / {all} total tracks', { ready: t.n(readyCount), all: t.n(totalCount) })}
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
            <ViewsLine own={own && openName ? { name: openName, limits: own } : undefined} className="text-xs sm:text-sm" />
            {asking && <AskForMusic songs={allSongs} onShow={show} />}
          </div>
          {totalCount === 0 && favoritesTicked && (
            <p className="px-4 py-6 text-sm text-zinc-400">{t('No favorites here. Click ♡ beside a song to add it.')}</p>
          )}
          {totalCount === 0 && !favoritesTicked && limits && (
            <p className="px-4 pt-6 text-sm text-zinc-400">
              {t('Nothing here fits {limits}.', { limits })}{' '}
              <button
                type="button"
                onClick={() => (own ? setOwn(null) : clearLimits())}
                className="font-medium text-indigo-300 underline"
              >
                {t('Clear Views')}
              </button>
            </p>
          )}
          {totalCount === 0 && !favoritesTicked && !limits && !asking && (
            <p className="px-4 py-6 text-sm text-zinc-400">
              {t('Nothing here matches.')}{' '}
              <button type="button" onClick={() => setAsking(true)} className="font-medium text-indigo-300 underline">
                {t('Ask for it')}
              </button>{' '}
              {t('and we’ll look for it.')}
            </p>
          )}
          {/* As many columns as fit, in reading order: across, then down. */}
          <div className="song-list grid grid-cols-[repeat(auto-fill,minmax(min(100%,25rem),1fr))]">
            {shownSongs.map((song, i) => (
              <SongRow
                key={i}
                song={song}
                isPlaying={Boolean(song.videoId) && song.videoId === nowPlayingId}
                isFavorite={Boolean(song.videoId && favorites.has(song.videoId))}
                playingRef={playingRef}
                onPlay={play}
                onHeart={keepPlace}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
