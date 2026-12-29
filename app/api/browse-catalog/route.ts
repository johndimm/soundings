import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { songFacts } from '@/app/lib/songFacts'

const SETS_DIR = join(process.cwd(), 'data', 'sets')
const GROUPS_FILE = join(process.cwd(), 'data', 'channel-groups.json')

type SongRaw = {
  title: string
  artist: string
  album: string
  year: number
  note: string
  videoId?: string | null
}

// Made once, at each deploy: a list made for every request may not be over 4.5 MB on Vercel.
// A mistake in the data stops the deploy, and the site stays as it was.
export const dynamic = 'force-static'

export async function GET() {
  const groupMap: Record<string, string> = {}
  const groups: Record<string, string[]> = JSON.parse(readFileSync(GROUPS_FILE, 'utf8'))
  for (const [group, channels] of Object.entries(groups)) {
    for (const ch of channels) groupMap[ch] = group
  }

  const files = readdirSync(SETS_DIR).filter(f => f.endsWith('.json')).sort()
  const songs: Record<string, unknown>[] = []

  for (const f of files) {
    const data = JSON.parse(readFileSync(join(SETS_DIR, f), 'utf8'))
    const channel: string = data.category
    const channelGroup = groupMap[channel] ?? 'Other'

    for (const set of data.sets) {
      for (const song of set.songs as SongRaw[]) {
        songs.push({
          title: song.title,
          artist: song.artist,
          album: song.album || '',
          year: song.year ? String(song.year) : '',
          note: song.note || '',
          videoId: song.videoId || null,
          set: set.title,
          channel,
          channelSlug: data.slug,
          channelGroup,
          ...songFacts(song.videoId),
        })
      }
    }
  }

  return Response.json(songs)
}
