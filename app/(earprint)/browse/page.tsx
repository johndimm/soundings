'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import AppHeader from '@/app/components/AppHeader'

type Song = {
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
  songs: Song[]
}

type Category = {
  category: string
  slug: string
  sets: SetDef[]
}

const CHANNELS_STORAGE_KEY = 'earprint-channels'
const ACTIVE_CHANNEL_KEY = 'earprint-active-channel'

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

export default function BrowsePage() {
  const router = useRouter()
  const [catalog, setCatalog] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const activeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    fetch('/api/browse-catalog')
      .then(r => r.json())
      .then((data: Category[]) => {
        setCatalog(data)
        if (data.length > 0) setSelectedSlug(data[0].slug)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedSlug])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
        const active = document.activeElement
        if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') return
        e.preventDefault()
        searchRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setSearch('')
        searchRef.current?.blur()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const q = search.trim().toLowerCase()

  const filteredCatalog = useMemo(() => {
    if (!q) return catalog
    return catalog
      .map(cat => {
        const catMatch = cat.category.toLowerCase().includes(q)
        const filteredSets = cat.sets
          .map(set => {
            const setMatch = set.title.toLowerCase().includes(q)
            const filteredSongs = set.songs.filter(
              s =>
                s.title.toLowerCase().includes(q) ||
                s.artist.toLowerCase().includes(q) ||
                s.note.toLowerCase().includes(q) ||
                s.album.toLowerCase().includes(q),
            )
            if (catMatch || setMatch) return set
            if (filteredSongs.length > 0) return { ...set, songs: filteredSongs }
            return null
          })
          .filter((s): s is SetDef => s !== null)
        if (filteredSets.length > 0) return { ...cat, sets: filteredSets }
        return null
      })
      .filter((c): c is Category => c !== null)
  }, [catalog, q])

  const selectedCategory = q
    ? filteredCatalog.length > 0 ? filteredCatalog[0] : null
    : filteredCatalog.find(c => c.slug === selectedSlug) ?? null

  const trackCounts = useMemo(() => {
    const sets = selectedCategory?.sets ?? []
    const ready = sets.reduce((n, s) => n + s.songs.filter(s => s.videoId).length, 0)
    const total = sets.reduce((n, s) => n + s.songs.length, 0)
    return { ready, total }
  }, [selectedCategory])

  const playSong = useCallback(
    (song: Song, categoryName: string) => {
      if (!song.videoId) return
      const channelId = ensureChannelExists(categoryName)
      if (channelId) switchToChannel(channelId)
      try {
        sessionStorage.setItem(
          'earprint-browse-play',
          JSON.stringify({
            videoId: song.videoId,
            title: song.title,
            artist: song.artist,
            album: song.album,
            note: song.note,
          }),
        )
      } catch {}
      router.push('/player')
    },
    [router],
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900 flex flex-col">
        <AppHeader />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-zinc-400 text-sm">Loading catalog...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 flex flex-col">
      <AppHeader />
      <div className="max-w-6xl mx-auto flex h-[calc(100dvh-2.75rem)] w-full min-h-0">
        {/* Category sidebar */}
        <div className="hidden w-48 shrink-0 flex-col border-r border-zinc-200 bg-white sm:flex">
          <div className="px-3 py-3 border-b border-zinc-100">
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search... ( / )"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 placeholder-zinc-400 outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-300"
            />
          </div>
          <div className="flex-1 overflow-y-auto py-1 px-1">
            {(q ? filteredCatalog : catalog).map(cat => {
              const isActive = selectedCategory?.slug === cat.slug
              const readyCount = cat.sets.reduce((n, s) => n + s.songs.filter(s => s.videoId).length, 0)
              const totalCount = cat.sets.reduce((n, s) => n + s.songs.length, 0)
              return (
                <button
                  key={cat.slug}
                  ref={isActive ? activeBtnRef : undefined}
                  type="button"
                  onClick={() => { setSelectedSlug(cat.slug); if (q) setSearch('') }}
                  className={`w-full text-left rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-900 font-medium'
                      : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                  }`}
                >
                  <span className="block truncate">{cat.category}</span>
                  <span className="text-[10px] text-zinc-400">{readyCount} / {totalCount}</span>
                </button>
              )
            })}
            {q && filteredCatalog.length === 0 && (
              <p className="px-3 py-4 text-xs text-zinc-400">No matches</p>
            )}
          </div>
        </div>

        {/* Mobile category selector */}
        <div className="sm:hidden w-full flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-zinc-200 bg-white flex gap-2">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tracks..."
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-sm text-zinc-800 placeholder-zinc-400 outline-none focus:border-zinc-400"
            />
            <select
              value={selectedSlug ?? ''}
              onChange={e => setSelectedSlug(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-700"
            >
              {catalog.map(cat => (
                <option key={cat.slug} value={cat.slug}>{cat.category}</option>
              ))}
            </select>
          </div>
          {selectedCategory && (
            <div className="flex-1 overflow-y-auto">
              <CategoryDetail
                category={selectedCategory}
                search={q}
                onPlay={playSong}
                trackCounts={trackCounts}
              />
            </div>
          )}
        </div>

        {/* Main content — desktop */}
        <div className="hidden sm:flex flex-1 min-h-0 flex-col overflow-y-auto">
          {selectedCategory ? (
            <CategoryDetail
              category={selectedCategory}
              search={q}
              onPlay={playSong}
              trackCounts={trackCounts}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-zinc-400 text-sm">Select a category</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function CategoryDetail({
  category,
  search,
  onPlay,
  trackCounts,
}: {
  category: Category
  search: string
  onPlay: (song: Song, categoryName: string) => void
  trackCounts: { ready: number; total: number }
}) {
  return (
    <div className="px-4 py-4 sm:px-6">
      <div className="mb-4">
        <h1 className="text-xl font-bold text-zinc-900">{category.category}</h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          {trackCounts.ready} / {trackCounts.total} tracks
        </p>
      </div>

      {category.sets.map((set, si) => {
        if (set.songs.length === 0) return null
        return (
          <div key={si} className="mb-5">
            <div className="mb-2">
              <h2 className="text-sm font-semibold text-zinc-700">{set.title}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{set.description}</p>
            </div>
            <div className="border border-zinc-200 rounded-xl overflow-hidden bg-white">
              {set.songs.map((song, i) => {
                const available = Boolean(song.videoId)
                const highlighted =
                  search &&
                  (song.title.toLowerCase().includes(search) ||
                    song.artist.toLowerCase().includes(search) ||
                    song.note.toLowerCase().includes(search) ||
                    song.album.toLowerCase().includes(search))
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!available}
                    onClick={available ? () => onPlay(song, category.category) : undefined}
                    className={`w-full text-left flex items-start gap-3 px-3 py-2 transition-colors ${
                      i > 0 ? 'border-t border-zinc-100' : ''
                    } ${available ? 'hover:bg-indigo-50 cursor-pointer' : 'bg-zinc-50 cursor-default'} ${highlighted ? 'bg-amber-50' : ''}`}
                  >
                    <span className={`text-xs w-5 text-right shrink-0 mt-0.5 tabular-nums ${available ? 'text-zinc-400' : 'text-zinc-300'}`}>
                      {i + 1}
                    </span>
                    {song.videoId ? (
                      <img
                        src={`https://img.youtube.com/vi/${song.videoId}/default.jpg`}
                        alt=""
                        className="w-12 h-9 rounded object-cover shrink-0 mt-0.5"
                      />
                    ) : (
                      <div className="w-12 h-9 rounded bg-zinc-200 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className={`text-sm truncate ${available ? 'font-medium text-zinc-900' : 'text-zinc-500'}`}>
                          {song.artist}
                        </span>
                        <span className={`text-sm truncate ${available ? 'text-zinc-400' : 'text-zinc-400'}`}>
                          — {song.title}
                        </span>
                        <span className="text-[10px] text-zinc-300 shrink-0 ml-auto tabular-nums">
                          {song.year || ''}
                        </span>
                      </div>
                      <p className={`text-xs leading-snug line-clamp-1 mt-0.5 ${available ? 'text-zinc-400' : 'text-zinc-300'}`}>
                        {song.note}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
