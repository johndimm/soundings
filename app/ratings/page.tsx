'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import AppHeader from '@/app/components/AppHeader'
import Heart from '@/app/components/Heart'
import { useT } from '@/app/components/Language'
import { normalizeSpotifyTrackId } from '@/app/lib/spotifyTrackId'
import { MY_SETS, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { useFavorites } from '@/app/lib/limits'
import type { HistoryEntry } from '@/app/player/historyEntry'
import type { CardState, PlaybackSource, Track } from '@/app/lib/playback/types'

/**
 * Build a playable CardState from a HistoryEntry. Spotify tracks store the full
 * `spotify:track:<id>` URI in `entry.uri`; YouTube tracks store the bare video ID.
 * Returns null for entries that can't be mapped to a playable id.
 */
function historyEntryToCardState(entry: HistoryEntry): CardState | null {
  const src: PlaybackSource = entry.source ?? 'spotify'
  if (src === 'youtube') {
    // Older entries were saved without an id, but their thumbnail URL contains it.
    const videoId = entry.uri?.trim() || entry.albumArt?.match(/\/vi\/([\w-]{11})\//)?.[1]
    if (!videoId) return null
    const track: Track = {
      id: videoId,
      name: entry.track,
      artist: entry.artist,
      album: '',
      albumArt: entry.albumArt ?? null,
      durationMs: 0,
      source: 'youtube',
      videoId,
    }
    return { track, reason: 'From History', coords: entry.coords }
  }
  const spotifyId = normalizeSpotifyTrackId(entry.uri ?? undefined)
  if (!spotifyId) return null
  const track: Track = {
    id: spotifyId,
    name: entry.track,
    artist: entry.artist,
    album: '',
    albumArt: entry.albumArt ?? null,
    durationMs: 0,
    source: 'spotify',
    uri: `spotify:track:${spotifyId}`,
  }
  return { track, reason: 'From History', coords: entry.coords }
}

const CHANNELS_STORAGE_KEY = 'earprint-channels'
const PAGE_SIZE = 50

interface Channel {
  id: string
  name: string
  cardHistory: HistoryEntry[]
  [key: string]: unknown
}

interface FlatEntry {
  entry: HistoryEntry
  channelId: string
  /** The channel that was on. */
  channelName: string
  /** The channel the song belongs to. */
  songChannel: string
  globalIndex: number
}

export default function RatingsPage() {
  const t = useT()
  const searchParams = useSearchParams()
  const router = useRouter()
  const channelFilter = searchParams.get('channel')

  const [channels, setChannels] = useState<Channel[]>([])
  const [mounted, setMounted] = useState(false)
  const [page, setPage] = useState(1)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [sortBy, setSortBy] = useState<'date' | 'title' | 'channel'>('date')
  const [sortAsc, setSortAsc] = useState(false)
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const favorites = useFavorites()
  /** Songs that Browse can show under Favorites. */
  const known = useMemo(() => new Set(catalog.map(s => s.videoId)), [catalog])
  const channelsOf = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const s of catalog) if (s.videoId && s.channel !== MY_SETS) map.set(s.videoId, [...(map.get(s.videoId) ?? []), s.channel])
    return map
  }, [catalog])
  /** With All on, or several channels, the channel that was on doesn't say where a song is from. */
  const songChannelOf = (entry: HistoryEntry, playedIn: string) => {
    const own = channelsOf.get(historyEntryToCardState(entry)?.track.videoId ?? '') ?? []
    return own.length === 0 || own.includes(playedIn) ? playedIn : own[0]
  }

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem(CHANNELS_STORAGE_KEY)
        const loaded: Channel[] = raw ? JSON.parse(raw) : []
        setChannels(loaded)
      } catch {}
    }
    load()
    loadBrowseCatalog().then(setCatalog).catch(() => {})
    setMounted(true)
    window.addEventListener('earprint-now-playing', load)
    return () => window.removeEventListener('earprint-now-playing', load)
  }, [])

  // Reset page when filters/sort change
  useEffect(() => {
    setPage(1)
    setSelectedKeys(new Set())
  }, [channelFilter, sortBy, sortAsc])

  const saveChannels = (updated: Channel[]) => {
    setChannels(updated)
    try {
      localStorage.setItem(CHANNELS_STORAGE_KEY, JSON.stringify(updated))
    } catch {}
  }

  const encodeSelectionKey = (channelId: string, index: number) => `${channelId}::${index}`

  const visibleChannels = channelFilter
    ? channels.filter(c => c.id === channelFilter)
    : channels

  // Flatten all entries across channels, then sort
  const allEntries: FlatEntry[] = visibleChannels.flatMap(ch =>
    [...ch.cardHistory].reverse().map((entry, reversedIdx) => ({
      entry,
      channelId: ch.id,
      channelName: ch.name,
      songChannel: songChannelOf(entry, ch.name),
      globalIndex: ch.cardHistory.length - 1 - reversedIdx,
    }))
  ).sort((a, b) => {
    let cmp = 0
    if (sortBy === 'title') cmp = (a.entry.track ?? '').localeCompare(b.entry.track ?? '')
    else if (sortBy === 'channel') {
      // Primary: channel name alphabetical. Secondary: newest first within a channel,
      // so grouping stays sensible even when the user toggles ascending.
      cmp = a.songChannel.localeCompare(b.songChannel)
      if (cmp === 0) cmp = (b.entry.playedAt ?? 0) - (a.entry.playedAt ?? 0) || b.globalIndex - a.globalIndex
    }
    else {
      // Entries saved before play times were recorded go last, newest first within their channel.
      cmp = (b.entry.playedAt ?? 0) - (a.entry.playedAt ?? 0)
      if (cmp === 0) cmp = b.globalIndex - a.globalIndex
    }
    return sortAsc ? -cmp : cmp
  })

  const totalPages = Math.max(1, Math.ceil(allEntries.length / PAGE_SIZE))
  const pageEntries = allEntries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const toggleSelect = (channelId: string, index: number) => {
    const key = encodeSelectionKey(channelId, index)
    setSelectedKeys(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  /**
   * Send the selected entries to the persistent PlayerClient as an ordered queue.
   * Order follows the current sort order of the flattened list (so Date↓ gives
   * newest-first, Title↑ gives alphabetical, etc.), not the order in which the
   * user ticked the checkboxes — a simpler mental model than tracking click order.
   */
  const enqueueAndGoToPlayer = (cards: CardState[]) => {
    if (cards.length === 0) return
    window.dispatchEvent(new CustomEvent('earprint:enqueue', { detail: { cards } }))
    router.push('/player')
  }

  /** Play `list` from `startIndex` on, in the order shown. */
  const playList = (list: FlatEntry[], startIndex: number) => {
    const card = historyEntryToCardState(list[startIndex].entry)
    if (!card) return
    if (card.track.source === 'spotify') {
      enqueueAndGoToPlayer([card])
      return
    }
    const playlist = list.slice(startIndex).flatMap(fe => {
      const track = historyEntryToCardState(fe.entry)?.track
      return track?.videoId
        ? [{ videoId: track.videoId, title: track.name, artist: track.artist, album: '', note: '', channel: fe.channelName }]
        : []
    })
    window.dispatchEvent(new CustomEvent('earprint-browse-play', { detail: { playlist, startIndex: 0 } }))
    router.push('/player')
  }

  const handlePlaySelectedKeys = () => {
    if (selectedKeys.size === 0) return
    const selected = allEntries.filter(
      fe => selectedKeys.has(encodeSelectionKey(fe.channelId, fe.globalIndex)) && historyEntryToCardState(fe.entry)
    )
    if (selected.length === 0) return
    playList(selected, 0)
    setSelectedKeys(new Set())
  }

  const handleRemoveSelectedKeys = () => {
    const toRemove = new Map<string, Set<number>>()
    for (const key of selectedKeys) {
      const sep = key.lastIndexOf('::')
      const cid = key.slice(0, sep)
      const idx = Number(key.slice(sep + 2))
      if (!toRemove.has(cid)) toRemove.set(cid, new Set())
      toRemove.get(cid)!.add(idx)
    }
    const updated = channels.map(c => {
      const removeSet = toRemove.get(c.id)
      if (!removeSet) return c
      return { ...c, cardHistory: c.cardHistory.filter((_, i) => !removeSet.has(i)) }
    })
    saveChannels(updated)
    setSelectedKeys(new Set())
  }

  const allPageSelected = pageEntries.length > 0 && pageEntries.every(
    fe => selectedKeys.has(encodeSelectionKey(fe.channelId, fe.globalIndex))
  )

  const allFilteredSelected = allEntries.length > 0 && allEntries.every(
    fe => selectedKeys.has(encodeSelectionKey(fe.channelId, fe.globalIndex))
  )

  const toggleSelectAll = () => {
    if (allPageSelected) {
      setSelectedKeys(prev => {
        const next = new Set(prev)
        for (const fe of pageEntries) next.delete(encodeSelectionKey(fe.channelId, fe.globalIndex))
        return next
      })
    } else {
      setSelectedKeys(prev => {
        const next = new Set(prev)
        for (const fe of pageEntries) next.add(encodeSelectionKey(fe.channelId, fe.globalIndex))
        return next
      })
    }
  }

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedKeys(new Set())
    } else {
      setSelectedKeys(new Set(
        allEntries.map(fe => encodeSelectionKey(fe.channelId, fe.globalIndex))
      ))
    }
  }

  const isChannelView = Boolean(channelFilter)
  const activeChannelName = isChannelView ? (channels.find(c => c.id === channelFilter)?.name ?? '') : ''

  // For map, collect history from visible channels
  if (!mounted) {
    return (
      <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-100 flex flex-col">
        <AppHeader />
      </div>
    )
  }

  return (
    <div className="min-h-screen scheme-dark bg-zinc-950 text-zinc-100 flex flex-col">
      <AppHeader />

      <div className="flex-1 max-w-[110rem] mx-auto w-full flex flex-col">
        {/* Header */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div>
            <h1 className="text-sm font-semibold text-zinc-100">
              {isChannelView ? `${t('Channel History')} — ${t(activeChannelName)}` : t('Listening History')}
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">{t.n(allEntries.length)} {t(allEntries.length === 1 ? 'song' : 'songs')}</p>
          </div>
          <div className="flex items-center gap-2">
            {allEntries.length > 0 && (
              <>
                <button
                  onClick={toggleSelectAllFiltered}
                  className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors"
                >
                  {t(allFilteredSelected ? 'Deselect all' : 'Select all')}
                </button>
                {totalPages > 1 && (
                  <button
                    onClick={toggleSelectAll}
                    className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors"
                  >
                    {t(allPageSelected ? 'Deselect page' : 'Select page')}
                  </button>
                )}
                {selectedKeys.size > 0 && (
                  <>
                    <button
                      onClick={handlePlaySelectedKeys}
                      className="text-xs px-3 py-1 rounded-full bg-zinc-200 text-zinc-900 hover:bg-white transition-colors"
                      title={t('Queue selected tracks and play in the player, in order')}
                    >
                      {t('Play')} {selectedKeys.size}
                    </button>
                    <button
                      onClick={handleRemoveSelectedKeys}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors"
                    >
                      {t('Delete')} {selectedKeys.size}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Sort */}
        <div className="px-4 pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mr-1">{t('Sort')}</span>
            {([
              ['date',     'Time'],
              ['title',    'Title'],
              ['channel',  'Channel'],
            ] as const).filter(([s]) => s !== 'channel' || !isChannelView).map(([s, label]) => (
              <button key={s}
                onClick={() => { if (sortBy === s) setSortAsc(v => !v); else { setSortBy(s); setSortAsc(s === 'title'); } }}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  sortBy === s ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                {t(label)}
                {sortBy === s && <span className="text-xs opacity-80">{sortAsc ? '↑' : '↓'}</span>}
              </button>
            ))}
          </div>
        </div>

        {/* History list */}
        {/* As many columns as fit, in reading order: across, then down. */}
        <div className="flex-1 px-4 grid content-start gap-x-6 gap-y-1 grid-cols-[repeat(auto-fill,minmax(min(100%,25rem),1fr))]">
          {allEntries.length === 0 && (
            <p className="text-zinc-400 text-sm py-4">
              {t('No history yet. Head to the')}{' '}
              <a href="/player" className="underline text-zinc-400 hover:text-zinc-100">{t('Player')}</a> {t('to start listening.')}
            </p>
          )}

          {pageEntries.map((fe, i) => {
            const { entry, channelId, songChannel, globalIndex } = fe
            const selKey = encodeSelectionKey(channelId, globalIndex)
            const isSelected = selectedKeys.has(selKey)
            const card = historyEntryToCardState(entry)
            const canPlay = card !== null
            const videoId = card?.track.videoId
            return (
              <div
                key={`${channelId}-${globalIndex}-${i}`}
                className={`flex items-center gap-2 py-1 rounded-lg px-1 transition-colors ${
                  isSelected ? 'bg-zinc-800' : 'hover:bg-zinc-900'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(channelId, globalIndex)}
                  className="flex-shrink-0 accent-zinc-400 cursor-pointer"
                />
                <button
                  type="button"
                  disabled={!canPlay}
                  onClick={() => playList(allEntries, (page - 1) * PAGE_SIZE + i)}
                  title={canPlay ? t('Play') : undefined}
                  className={`group flex-1 min-w-0 flex items-center gap-2 bg-zinc-900 rounded-xl px-2 py-1 text-left ${
                    canPlay ? 'cursor-pointer hover:bg-indigo-950' : 'cursor-not-allowed'
                  }`}
                >
                  {entry.albumArt ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.albumArt}
                      alt=""
                      className="w-9 h-9 rounded-md object-cover flex-shrink-0 group-disabled:opacity-40"
                    />
                  ) : (
                    <span className="w-9 h-9 flex-shrink-0 rounded-md bg-zinc-700 group-disabled:opacity-40" />
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block text-zinc-100 text-xs font-medium truncate group-enabled:group-hover:underline">{entry.track}</span>
                    <span className="block text-zinc-400 text-xs truncate">{entry.artist}</span>
                  </span>
                </button>
                {videoId && known.has(videoId) ? (
                  <Heart
                    videoId={videoId}
                    on={favorites.has(videoId)}
                    className={`size-[36px] rounded-lg text-lg hover:bg-zinc-800 ${favorites.has(videoId) ? 'text-rose-400' : 'text-zinc-500 hover:text-zinc-200'}`}
                  />
                ) : <span className="size-[36px] shrink-0" />}
                {!isChannelView && (
                  <span className="text-xs text-zinc-400 flex-shrink-0 hidden sm:block w-28 text-right leading-tight">
                    {t(songChannel)}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 flex items-center justify-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="text-xs px-3 py-1 rounded border border-zinc-700 text-zinc-400 hover:text-zinc-100 hover:border-zinc-500 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              ← {t('Prev')}
            </button>
            <span className="text-xs text-zinc-400">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="text-xs px-3 py-1 rounded border border-zinc-700 text-zinc-400 hover:text-zinc-100 hover:border-zinc-500 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              {t('Next')} →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
