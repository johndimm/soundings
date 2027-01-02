import { useSyncExternalStore } from 'react'
import { plain } from '@/app/components/filterpanel/SearchFilter'
import { widened } from '@/app/components/filterpanel/widened'
import { FAVORITES_SET, MY_SETS, favoritesAsSet, type FlatSong } from './browseCatalog'
import { LIMIT_LISTS, allLimits, fitsLimits, readFavorites, save, stored, subscribe, useFavorites, type Limits } from './limits'

/** The filters in Browse, each inside the one before it where it says so. */
export const BROWSE_FIELDS = [
  { field: 'channelGroup' },
  { field: 'channel', within: 'channelGroup' },
  { field: 'set', within: 'channel' },
  { field: 'artistName' },
] as const
export const SEARCH_FIELDS = ['title', 'artist', 'album', 'note'] as const

/** What is ticked and searched for in Browse. With `limits` it has Views of its own; without, the ones chosen now apply. */
export type Selection = { ticks: Record<string, string[]>; search: string; limits?: Partial<Limits> }
/** A channel someone made from a selection. It keeps the choices, not the songs, so new songs that match join it. */
export type MyChannel = { id: string; name: string; selection: Selection }

const KEY = 'earprint-my-channels'
const PREFIX = 'mine-'
export const isMine = (channelId: string) => channelId.startsWith(PREFIX)

const FAVORITES: MyChannel = {
  id: `${PREFIX}favorites`, name: FAVORITES_SET,
  selection: { ticks: { channelGroup: [MY_SETS], channel: [MY_SETS], set: [FAVORITES_SET] }, search: '' },
}
export const FAVORITES_ID = FAVORITES.id

const NONE: MyChannel[] = []
const readSaved = stored<MyChannel[]>(KEY, v => (Array.isArray(v) ? (v as MyChannel[]).filter(c => c?.id && c.name && c.selection?.ticks) : NONE))
let withFavorites = { saved: NONE, all: [FAVORITES] }
/** The same list for everyone who asks, until it changes. */
function all(saved: MyChannel[], favorites: Set<string>): MyChannel[] {
  if (!favorites.size) return saved
  if (withFavorites.saved !== saved) withFavorites = { saved, all: [FAVORITES, ...saved] }
  return withFavorites.all
}

/** Favorites, while there are any, and the channels made in Browse. */
export const readMyChannels = () => all(readSaved(), readFavorites())
export function useMyChannels(): MyChannel[] {
  const saved = useSyncExternalStore(subscribe, readSaved, () => NONE)
  return all(saved, useFavorites())
}

export function saveMyChannel(channel: Omit<MyChannel, 'id'> & { id?: string }): string {
  const id = channel.id ?? `${PREFIX}${Date.now().toString(36)}`
  const now = readSaved()
  const next = { ...channel, id }
  save(KEY, now.some(c => c.id === id) ? now.map(c => (c.id === id ? next : c)) : [...now, next])
  return id
}
export const deleteMyChannel = (id: string) => save(KEY, readSaved().filter(c => c.id !== id))

/** Whether a channel can be called this. Player finds channels by their names. */
export function isNameFree(name: string, catalog: FlatSong[], id?: string): boolean {
  const key = name.trim().toLowerCase()
  return !['all', MY_SETS.toLowerCase(), FAVORITES_SET.toLowerCase()].includes(key) &&
    !catalog.some(s => s.channel.toLowerCase() === key || s.channelGroup.toLowerCase() === key) &&
    !readSaved().some(c => c.id !== id && c.name.toLowerCase() === key)
}

const sorted = ({ ticks, search, limits }: Selection) => {
  const { low, high, ...lists } = allLimits(limits)
  return JSON.stringify([search.trim(), ...BROWSE_FIELDS.map(({ field }) => [...(ticks[field] ?? [])].sort()), low, high, ...LIMIT_LISTS.map(k => [...lists[k]].sort())])
}
/** Its own Views, if it has any. What is chosen under Views then doesn't touch it. */
export const ownViews = (c: MyChannel): Limits | null =>
  c.selection.limits && !isEmpty({ ticks: {}, search: '', limits: c.selection.limits }) ? allLimits(c.selection.limits) : null

export const isEmpty = (selection: Selection) => sameSelection(selection, { ticks: {}, search: '' })
export const sameSelection = (a: Selection, b: Selection) => sorted(a) === sorted(b)

/** A favorite is in a list once: from its own set, or else from Favorites. */
export function withoutCopies(songs: FlatSong[]): FlatSong[] {
  const own = new Set(songs.filter(s => s.channelSlug !== 'favorites').map(s => s.videoId))
  return songs.filter(s => s.channelSlug !== 'favorites' || !own.has(s.videoId))
}

/** The songs that Browse lists for a selection, before the Views chosen now. */
export function songsIn({ ticks, search, limits }: Selection, catalog: FlatSong[], favorites: Set<string>): FlatSong[] {
  const mine = Object.values(ticks).some(v => v.includes(MY_SETS) || v.includes(FAVORITES_SET))
  const rows = mine ? [...catalog, ...favoritesAsSet(catalog, favorites)] : catalog
  const wanted = plain(search).trim()
  const masks = widened(rows, BROWSE_FIELDS, BROWSE_FIELDS.map(({ field }) => {
    const values = ticks[field]
    return rows.map(s => !values?.length || values.includes(s[field]))
  }))
  const within = allLimits(limits)
  return withoutCopies(rows.filter((s, i) => masks.every(m => m[i]) && (s.channel === MY_SETS || fitsLimits(s, within, favorites)) && (!wanted || SEARCH_FIELDS.some(f => plain(s[f]).includes(wanted)))))
}

/** The songs of a channel, marked when Views don't count for them. */
export const songsOf = (c: MyChannel, catalog: FlatSong[], favorites: Set<string>) => {
  const songs = songsIn(c.selection, catalog, favorites)
  return ownViews(c) ? songs.map(s => ({ ...s, settled: true })) : songs
}

/** The songs of the channels with these names, both built-in ones and someone's own. */
export function songsOfChannels(names: string[], catalog: FlatSong[], favorites: Set<string>): (FlatSong & { settled?: boolean })[] {
  return [
    ...catalog.filter(s => s.channel !== MY_SETS && (names.includes('All') || names.includes(s.channel))),
    ...readMyChannels().filter(c => names.includes(c.name)).flatMap(c => songsOf(c, catalog, favorites)),
  ]
}
