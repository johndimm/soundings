import type { ListenEvent } from '@/app/lib/llm'
import type { PlaybackSource } from '@/app/lib/playback/types'

export interface HistoryEntry extends ListenEvent {
  albumArt: string | null
  uri: string | null
  category?: string
  /** Which source this track was played from. */
  source?: PlaybackSource
  /** Fraction of the track that was played, 0–1. */
  listenFrac?: number
  /** Epoch ms when the track last started. Absent on entries saved before this was recorded. */
  playedAt?: number
  // coords is inherited from ListenEvent (coords?: {x,y})
}
