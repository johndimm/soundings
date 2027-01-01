import { useT } from '@/app/components/Language'
import { useEffect, useState } from 'react'
import { MY_SETS, getCachedBrowseCatalog, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { fitsLimits, useFavorites, useLimits, type Limits } from '@/app/lib/limits'

type Counts = Map<string, { fitting: number; total: number }>

/** Every name a song counts for: its channel, its group and All. A video in several sets counts once. */
function count(catalog: FlatSong[], limits: Limits, favorites: Set<string>): Counts {
  const seen = new Map<string, { fitting: Set<string>; total: Set<string> }>()
  for (const song of catalog) {
    if (!song.videoId || song.channel === MY_SETS) continue
    const fits = fitsLimits(song, limits, favorites)
    for (const name of [`channel ${song.channel}`, `group ${song.channelGroup}`, 'channel All']) {
      let songs = seen.get(name)
      if (!songs) seen.set(name, (songs = { fitting: new Set(), total: new Set() }))
      songs.total.add(song.videoId)
      if (fits) songs.fitting.add(song.videoId)
    }
  }
  return new Map([...seen].map(([name, { fitting, total }]) => [name, { fitting: fitting.size, total: total.size }]))
}

/** All the buttons show the same moment, so they share one count. */
let last: { catalog: FlatSong[]; limits: Limits; favorites: Set<string>; counts: Counts } | undefined
function counted(catalog: FlatSong[], limits: Limits, favorites: Set<string>): Counts {
  if (last?.catalog !== catalog || last.limits !== limits || last.favorites !== favorites) {
    last = { catalog, limits, favorites, counts: count(catalog, limits, favorites) }
  }
  return last.counts
}

/** How many songs of a channel or group fit the chosen years and quality. Follows the sliders while they move. */
export default function SongCount({ channel, group, className = 'text-right' }: { channel?: string; group?: string; className?: string }) {
  const [catalog, setCatalog] = useState(getCachedBrowseCatalog)
  const t = useT()
  const limits = useLimits()
  const favorites = useFavorites()
  useEffect(() => { loadBrowseCatalog().then(setCatalog).catch(() => {}) }, [])
  const songs = catalog && counted(catalog, limits, favorites).get(group ? `group ${group}` : `channel ${channel}`)
  if (!songs) return null
  return (
    <span
      data-songs
      data-none={songs.fitting === 0 || undefined}
      title={`${t.n(songs.fitting)} ${t(songs.fitting === 1 ? 'song' : 'songs')}`}
      // As wide as its largest number, so that the buttons keep their places while a slider moves.
      style={{ minWidth: `${t.n(songs.total).length}ch` }}
      className={`inline-block shrink-0 text-[11px] leading-none font-normal tabular-nums opacity-70 ${className}`}
    >
      {t.n(songs.fitting)}
    </span>
  )
}
