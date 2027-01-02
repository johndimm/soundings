import { MY_SETS, type FlatSong } from './browseCatalog'

const KEY = 'earprint-song-shown'
/** Event: another song is in the player, whether or not it has started. */
export const SONG_SHOWN = 'earprint-song-shown'

export function rememberSongShown(videoId: string, from?: { channel: string; set: string }) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...from, videoId })) } catch {}
  window.dispatchEvent(new Event(SONG_SHOWN))
}

/** The name of the channel that is on in the player. */
export function channelInPlayer(): string | undefined {
  try {
    const id = localStorage.getItem('earprint-active-channel')
    const channels: { id: string; name: string }[] = JSON.parse(localStorage.getItem('earprint-channels') ?? '[]')
    return channels.find(c => c.id === id)?.name
  } catch {
    return undefined
  }
}

/** False while the player still has a song from before another channel was chosen. */
export function fitsChannelOn(channel: string): boolean {
  // One of their own can have songs from anywhere.
  if (localStorage.getItem('earprint-active-channel')?.startsWith('mine-')) return true
  const on = channelInPlayer()
  return !on || on === 'All' || on === channel
}

/** The song in the player. It can be in several sets: the one it was picked from first, as the player shows. */
export function songInPlayer(songs: FlatSong[]): FlatSong | undefined {
  let shown: { videoId: string; channel?: string; set?: string } | null = null
  try { shown = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch {}
  if (!shown) return undefined
  const having = songs.filter(s => s.videoId === shown.videoId)
  const channel = channelInPlayer()
  return having.find(s => s.channel === shown.channel && s.set === shown.set) ?? having.find(s => s.channel === channel) ?? having.find(s => s.channel !== MY_SETS) ?? having[0]
}
