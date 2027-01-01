import { useEffect, useMemo, useState } from 'react'
import { MY_SETS, loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { FAVORITE, fitsLimits, useFavorites, useLimits } from '@/app/lib/limits'

/** The songs of some channels that can be played, and how many of them fit Views. Names are joined with line breaks. */
export function useFitting(channelNames: string) {
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const limits = useLimits()
  const favorites = useFavorites()

  useEffect(() => {
    loadBrowseCatalog().then(setCatalog).catch(() => {})
  }, [])

  const songs = useMemo(() => {
    const names = channelNames.split('\n')
    const here = catalog.filter(s => s.videoId && s.channel !== MY_SETS && (names.includes('All') || names.includes(s.channel)))
    return [...new Map(here.map(s => [s.videoId, { ...s, favorite: favorites.has(s.videoId!) ? FAVORITE : '' }])).values()]
  }, [catalog, channelNames, favorites])
  const fitting = useMemo(() => songs.filter(s => fitsLimits(s, limits, favorites)).length, [songs, limits, favorites])

  return { catalog, songs, fitting, limits, favorites }
}
