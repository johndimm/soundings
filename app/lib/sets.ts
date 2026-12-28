import { readFileSync, readdirSync, existsSync } from 'fs'
import { join } from 'path'
import { songFacts } from '@/app/lib/songFacts'

const SETS_DIR = join(process.cwd(), 'data', 'sets')

export type SetSong = {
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
  flow: string
  songs: SetSong[]
}

type CategoryData = {
  category: string
  slug: string
  sets: SetDef[]
}

const categoryCache = new Map<string, CategoryData>()

/** Maps category display name (lowercased) → file slug, built on first use. */
let nameToSlug: Map<string, string> | null = null

function buildNameToSlug(): Map<string, string> {
  if (nameToSlug) return nameToSlug
  nameToSlug = new Map()
  try {
    for (const f of readdirSync(SETS_DIR).filter(f => f.endsWith('.json'))) {
      const slug = f.replace('.json', '')
      const data = JSON.parse(readFileSync(join(SETS_DIR, f), 'utf8')) as CategoryData
      nameToSlug.set(data.category.toLowerCase(), slug)
      nameToSlug.set(slug, slug)
      categoryCache.set(slug, data)
    }
  } catch { /* empty */ }
  return nameToSlug
}

/** Server-side cursor: tracks the next song index to serve per channel slug. */
const servedCursor = new Map<string, number>()
/** Cached shuffled song lists so the order is stable within a server session. */
const shuffledCache = new Map<string, { song: SetSong; set: SetDef }[]>()

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/['']/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function resolveSlug(channelName: string): string | null {
  const map = buildNameToSlug()
  const byName = map.get(channelName.toLowerCase())
  if (byName) return byName
  const bySlugify = slugify(channelName)
  if (map.has(bySlugify)) return bySlugify
  return null
}

function loadCategory(slug: string): CategoryData | null {
  if (categoryCache.has(slug)) return categoryCache.get(slug)!
  const filePath = join(SETS_DIR, `${slug}.json`)
  if (!existsSync(filePath)) return null
  try {
    const data = JSON.parse(readFileSync(filePath, 'utf8')) as CategoryData
    categoryCache.set(slug, data)
    return data
  } catch {
    return null
  }
}

function findCategoryForChannel(channelName: string): { data: CategoryData; slug: string } | null {
  const slug = resolveSlug(channelName)
  if (!slug) return null
  const data = loadCategory(slug)
  return data ? { data, slug } : null
}

export type SetTrackResult = {
  videoId: string
  title: string
  artist: string
  album: string
  year: number
  note: string
  setTitle: string
  setDescription: string
}

/**
 * Strip parenthetical suffixes and common YouTube tags for fuzzy matching.
 * "Blue In Green (Official Audio)" → "blue in green"
 */
function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s*[\(\[].*?[\)\]]/g, '')
    .replace(/\s*(official|audio|video|hd|hq|remaster(ed)?|full|lyrics?|live)\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Get pre-resolved songs for a channel name. Returns songs that have videoIds.
 * Uses a server-side cursor so each call returns the next batch, never repeating.
 * Returns null when the set is exhausted (caller should fall through to LLM).
 */
export function getSetSongs(
  channelName: string,
  _alreadyHeard: string[],
  count: number
): SetTrackResult[] | null {
  const result = findCategoryForChannel(channelName)
  if (!result) return null
  const { data: category, slug } = result

  // Use cached shuffled order if available; otherwise flatten and shuffle
  let allSongs = shuffledCache.get(slug)
  if (!allSongs) {
    allSongs = []
    for (const set of category.sets) {
      for (const song of set.songs) {
        if (song.videoId) allSongs.push({ song, set })
      }
    }
    // Fisher-Yates shuffle for variety on each server start
    for (let i = allSongs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[allSongs[i], allSongs[j]] = [allSongs[j], allSongs[i]]
    }
    shuffledCache.set(slug, allSongs)
  }

  const cursor = servedCursor.get(slug) ?? 0
  if (cursor >= allSongs.length) return null // exhausted

  const results: SetTrackResult[] = []
  const end = Math.min(cursor + count, allSongs.length)

  for (let i = cursor; i < end; i++) {
    const { song, set } = allSongs[i]
    results.push({
      videoId: song.videoId!,
      title: song.title,
      artist: song.artist,
      album: song.album,
      year: song.year,
      note: song.note,
      setTitle: set.title,
      setDescription: set.description,
    })
  }

  servedCursor.set(slug, end)
  return results.length > 0 ? results : null
}

/** Reset the cursor for a channel (e.g. when switching back to it). */
export function resetSetCursor(channelName: string): void {
  const slug = resolveSlug(channelName)
  if (slug) servedCursor.delete(slug)
}

/** Check if a channel name matches any available set category. */
export function hasSetForChannel(channelName: string): boolean {
  return resolveSlug(channelName) !== null
}

/** Return the full set song list for a channel (for the set list UI). */
export function getFullSetList(channelName: string): {
  category: string
  slug: string
  sets: { title: string; description: string; songs: SetSong[] }[]
} | null {
  const result = findCategoryForChannel(channelName)
  if (!result) return null
  const { data, slug } = result
  return {
    category: data.category,
    slug,
    sets: data.sets.map(s => ({
      title: s.title,
      description: s.description,
      songs: s.songs.map(song => ({ ...song, ...songFacts(song.videoId) })),
    })),
  }
}

/** List all available set category slugs. */
export function listSetSlugs(): string[] {
  try {
    return readdirSync(SETS_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''))
      .sort()
  } catch {
    return []
  }
}
