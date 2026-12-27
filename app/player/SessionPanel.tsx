'use client'

import { ListenEvent } from '@/app/lib/llm'
import { type CardState, type PlaybackSource } from '@/app/lib/playback/types'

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

interface Props {
  queue: CardState[]
  loadingNext: boolean
  onPlayQueueItem: (index: number) => void
  onRemoveQueueItem: (index: number) => void
  pendingSuggestions: { search: string; reason: string; spotifyId?: string }[]
  /** True while resolving DJ picks into the queue (automatic). */
  promotingDjPending?: boolean
  /** DJ rows are waiting because the 3-slot queue is full. */
  pendingQueueBlocked?: boolean
  /** Hide the queue/up-next section (e.g. when a set list handles playback). */
  hideQueue?: boolean
}

export default function SessionPanel({
  queue,
  loadingNext,
  onPlayQueueItem,
  onRemoveQueueItem,
  pendingSuggestions,
  promotingDjPending = false,
  pendingQueueBlocked = false,
  hideQueue = false,
}: Props) {
  const queueCount = queue.length
  const pendingCount = pendingSuggestions.length
  return (
    <div className="flex flex-col gap-4 text-white w-full">

      {hideQueue ? null : (
        <div data-guide="up-next" className="flex flex-col gap-1">
          <div className="flex items-center justify-between w-full">
            <span className="text-xs text-zinc-500 uppercase tracking-wide">
              Queue{queueCount > 0 ? ` (${queueCount})` : ''}
            </span>
            {(loadingNext || promotingDjPending) && (
              <div className="flex items-center gap-1.5 text-zinc-300">
                <div className="w-3.5 h-3.5 border border-zinc-500 border-t-zinc-200 rounded-full animate-spin" />
                <span className="text-xs">{promotingDjPending ? 'Adding…' : 'Asking the DJ…'}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 mt-1">
            <div className="flex flex-col gap-1">
              {loadingNext && queue.length === 0 && (
                <div className="flex items-center gap-2 text-zinc-500 text-xs py-2 italic">
                  Searching for songs…
                </div>
              )}
              {queue.length === 0 && !loadingNext && pendingSuggestions.length === 0 && (
                <p className="text-zinc-700 text-xs">Nothing queued yet.</p>
              )}
              {queue.map((card, i) => (
                <div key={`${card.track.uri ?? card.track.id}-${i}`} className="flex items-center gap-1">
                  <div className="flex items-center gap-3 bg-zinc-900 rounded-xl p-2 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onPlayQueueItem(i)}
                      className="flex items-center gap-3 flex-shrink-0 text-left hover:opacity-80 transition-opacity"
                      title="Play now"
                    >
                      <span className="text-zinc-600 text-xs w-3">{i + 1}</span>
                      {card.track.albumArt ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={card.track.albumArt}
                          alt={card.track.album}
                          className="w-10 h-10 rounded-md object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-md bg-zinc-800 flex items-center justify-center">
                          <span className="text-lg">♪</span>
                        </div>
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onPlayQueueItem(i)}
                        title="Play now"
                        className="text-white text-sm font-medium truncate block w-full text-left hover:text-green-400 transition-colors"
                      >
                        {card.track.name}
                      </button>
                      <p className="text-zinc-400 text-xs truncate">{card.track.artist}</p>
                      {card.reason && (
                        <p className="text-zinc-300 text-xs leading-snug mt-0.5 line-clamp-3">{card.reason}</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => onRemoveQueueItem(i)}
                    className="flex-shrink-0 text-zinc-600 hover:text-zinc-300 transition-colors px-2 py-2"
                    title="Remove from queue"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {pendingSuggestions.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-[10px] text-zinc-600 uppercase tracking-wide">
                  Up next{pendingCount > 0 ? ` (${pendingCount})` : ''}
                </span>
                {pendingSuggestions.map((s, i) => (
                  <div key={i} className="text-xs px-1">
                    <div className="text-white text-sm font-semibold leading-tight">{s.search}</div>
                    <div className="text-zinc-400 leading-relaxed mt-0.5">{s.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
