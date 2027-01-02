import { useSyncExternalStore } from 'react'
import type { T } from './lang'
import { LOVED_STEPS, MOVES, VIEW_NAMES, VIEW_STEPS } from './songFactNames'

/** Years and quality chosen in the player. They limit what it picks at random, and what Browse shows. */
export type Limits = {
  /** Years; null leaves that end open. */
  low: number | null
  high: number | null
  honors: string[]
  views: string[]
  video: string[]
  loved: string[]
  moves: string[]
  picture: string[]
  favorite: string[]
  /** When they were last cleared, so that the controls start over. */
  cleared?: number
}

export const FAVORITE = '♥ My favorites'

/** What the limits look at. */
export type Limited = { videoId?: string | null; year?: string | number; honors?: string; views?: string; video?: string; loved?: string; moves?: string; picture?: string; /** It comes from a channel with Views of its own, so these don't count. */ settled?: boolean }

/** The fields that are lists of choices. */
export const LIMIT_LISTS = ['honors', 'views', 'video', 'loved', 'moves', 'picture', 'favorite'] as const
const NONE: Limits = { low: null, high: null, honors: [], views: [], video: [], loved: [], moves: [], picture: [], favorite: [] }
export const allLimits = (some?: Partial<Limits>): Limits => ({ ...NONE, ...some })
const CHANNELS_KEY = 'earprint-channels-on'
const LIMITS_KEY = 'earprint-limits'
const FAVORITES_KEY = 'earprint-favorites'
const OLD_START_KEY = 'earprint-old-start'
const CHANGED = 'earprint-limits-changed'

/** Reads a stored value again only when it has changed, so that React sees the same object until then. */
export function stored<T>(key: string, parse: (v: unknown) => T) {
  let raw: string | null | undefined
  let value = parse(null)
  return () => {
    try {
      const now = localStorage.getItem(key)
      if (now !== raw) {
        raw = now
        value = parse(now && JSON.parse(now))
      }
    } catch {}
    return value
  }
}

export const readLimits = stored<Limits>(LIMITS_KEY, v => ({ ...NONE, ...(v as Partial<Limits> | null) }))
export const readFavorites = stored(FAVORITES_KEY, v => new Set(Array.isArray(v) ? (v as string[]) : []))

export function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
  window.dispatchEvent(new Event(CHANGED))
}

export function saveLimits(change: Partial<Limits>) {
  const next = { ...readLimits(), ...change }
  if (JSON.stringify(next) !== JSON.stringify(readLimits())) save(LIMITS_KEY, next)
}
export const clearLimits = () => save(LIMITS_KEY, { ...NONE, cleared: Date.now() })
/** Puts these in place of all that was chosen, and makes the controls start over from them. */
export const replaceLimits = (limits: Partial<Limits>) => save(LIMITS_KEY, { ...NONE, ...limits, cleared: Date.now() })

const START: Partial<Limits> = { loved: LOVED_STEPS.slice(-2), moves: [MOVES.yes] }

/** A newcomer starts with songs that people love and a video worth watching. Never replaces what someone chose, or cleared. */
export function startWithTheBest() {
  try { if (localStorage.getItem(LIMITS_KEY)) return } catch { return }
  saveLimits(START)
}

const NEWCOMER_KEY = 'earprint-newcomer'

/** For someone whose first page isn't the player: they came for something in particular, so nothing is hidden yet. */
export function awaitFirstPlayer() {
  try { localStorage.setItem(NEWCOMER_KEY, '1') } catch {}
}

/** Their first time in the player. True once. */
export function firstPlayer(): boolean {
  try {
    if (!localStorage.getItem(NEWCOMER_KEY)) return false
    localStorage.removeItem(NEWCOMER_KEY)
  } catch { return false }
  startWithTheBest()
  return true
}

/** Until December 2026 a newcomer started with Huge hits. Whoever still has just that gets the new start, once. */
export function replaceOldStart() {
  try {
    if (localStorage.getItem(OLD_START_KEY)) return
    localStorage.setItem(OLD_START_KEY, 'done')
  } catch { return }
  const old = { ...NONE, views: VIEW_STEPS.slice(-1) }
  const now = readLimits()
  if ((Object.keys(old) as (keyof Limits)[]).every(k => JSON.stringify(now[k]) === JSON.stringify(old[k])) && !now.cleared) saveLimits({ ...START, views: [] })
}

export function toggleFavorite(videoId: string) {
  const next = new Set(readFavorites())
  if (!next.delete(videoId)) next.add(videoId)
  save(FAVORITES_KEY, [...next])
}

export const subscribe = (changed: () => void) => {
  window.addEventListener(CHANGED, changed)
  window.addEventListener('storage', changed)
  return () => {
    window.removeEventListener(CHANGED, changed)
    window.removeEventListener('storage', changed)
  }
}
const NO_FAVORITES = new Set<string>()
export const useLimits = () => useSyncExternalStore(subscribe, readLimits, () => NONE)
export const useFavorites = () => useSyncExternalStore(subscribe, readFavorites, () => NO_FAVORITES)


const ALL = ['All']
/** Event: All was chosen outside the player, or the channels whose ids are its detail. */
export const ALL_CHOSEN = 'earprint-all-chosen'
/** Event: one channel was chosen outside the player, its id is the detail. Starts one of its songs, as on the player. */
export const CHANNEL_CHOSEN = 'earprint-channel-chosen'
const readChannelsOn = stored(CHANNELS_KEY, v => (Array.isArray(v) && v.length ? (v as string[]) : ALL))
/** Names of the channels that the player picks from. */
export const useChannelsOn = () => useSyncExternalStore(subscribe, readChannelsOn, () => ALL)
export function saveChannelsOn(names: string[]) {
  if (names.join('\n') !== readChannelsOn().join('\n')) save(CHANNELS_KEY, names)
}
/** Chooses All, for the next song. */
export function chooseAll() {
  // For a player that isn't there yet: it starts from these.
  try {
    localStorage.setItem('earprint-active-channel', 'earprint-all')
    localStorage.removeItem('earprint-left-out')
  } catch {}
  saveChannelsOn(ALL)
  window.dispatchEvent(new Event(ALL_CHOSEN))
}

/** The chosen limits in a few words, '' without any. */
export function describeLimits({ low, high, honors, views, video, loved, moves, picture, favorite }: Limits, t: T): string {
  const or = (values: string[]) => values.map(v => t(v)).join(t(' or '))
  const years = low && high ? (low === high ? `${low}` : `${low}–${high}`) : low ? t('{year} and later', { year: low }) : high ? t('up to {year}', { year: high }) : ''
  const seen = or(views.map(v => VIEW_NAMES[VIEW_STEPS.indexOf(v)]))
  return [years, or(favorite), or(honors), seen, or(loved), or(video), or(moves), or(picture)].filter(Boolean).join(' · ')
}

export function fitsLimits(song: Limited, { low, high, honors, views, video, loved, moves, picture, favorite }: Limits, favorites: Set<string>): boolean {
  if (song.settled) return true
  const year = Number(song.year) || null
  if ((low || high) && (!year || year < (low ?? -Infinity) || year > (high ?? Infinity))) return false
  if (honors.length && !song.honors?.split(', ').some(h => honors.includes(h))) return false
  if (views.length && !views.includes(song.views ?? '')) return false
  if (video.length && !video.includes(song.video ?? '')) return false
  if (loved.length && !loved.includes(song.loved ?? '')) return false
  if (moves.length && !moves.includes(song.moves ?? '')) return false
  if (picture.length && !picture.includes(song.picture ?? '')) return false
  return !favorite.length || Boolean(song.videoId && favorites.has(song.videoId))
}
