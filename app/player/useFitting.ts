import { useEffect, useMemo, useState } from 'react'
import { loadBrowseCatalog, type FlatSong } from '@/app/lib/browseCatalog'
import { songsOfChannels, useMyChannels } from '@/app/lib/myChannels'
import { FAVORITE, fitsLimits, useFavorites, useLimits } from '@/app/lib/limits'

/** The songs of some channels that can be played, and how many of them fit Views. Names are joined with line breaks. */
export function useFitting(channelNames: string) {
  const [catalog, setCatalog] = useState<FlatSong[]>([])
  const limits = useLimits()
  const favorites = useFavorites()
  const mine = useMyChannels()

  useEffect(() => {
    loadBrowseCatalog().then(setCatalog).catch(() => {})
  }, [])

  const songs = useMemo(() => {
    const here = songsOfChannels(channelNames.split('\n'), catalog, favorites).filter(s => s.videoId)
    return [...new Map(here.map(s => [s.videoId, { ...s, favorite: favorites.has(s.videoId!) ? FAVORITE : '' }])).values()]
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a channel of their own can have changed
  }, [catalog, channelNames, favorites, mine])
  const fitting = useMemo(() => songs.filter(s => fitsLimits(s, limits, favorites)).length, [songs, limits, favorites])

  return { catalog, songs, fitting, limits, favorites }
}
