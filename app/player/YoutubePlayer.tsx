'use client'
import { useRef, useImperativeHandle, forwardRef, useMemo, useEffect, useState, useCallback } from 'react'
import { useT } from '@/app/components/Language'
import { extractYoutubeVideoIdLoose } from '@/app/lib/youtubeVideoId'
import { noteEmbedLoad, recordPlayback } from '@/app/lib/playbackLog'

// ── Minimal YT IFrame API types ──────────────────────────────────────────────
interface YTPlayer {
  getCurrentTime(): number
  getDuration(): number
  /** YT.PlayerState: -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued */
  getPlayerState(): number
  pauseVideo(): void
  playVideo(): void
  seekTo(seconds: number, allowSeekAhead?: boolean): void
  setVolume(v: number): void
  getVolume(): number
  destroy(): void
  loadVideoById(videoIdOrObj: string | { videoId: string; startSeconds?: number }, startSeconds?: number): void
  cueVideoById(videoIdOrObj: string | { videoId: string; startSeconds?: number }, startSeconds?: number): void
}
interface YTPlayerOptions {
  events?: {
    onReady?: (e: { target: YTPlayer }) => void
    onStateChange?: (e: { data: number }) => void
    onError?: (e: { data: number }) => void
  }
}
interface YTNamespace {
  Player: new (el: HTMLIFrameElement, opts?: YTPlayerOptions) => YTPlayer
  PlayerState: { ENDED: number }
}
declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

// ── Singleton YT API loader ───────────────────────────────────────────────────
let ytApiReady = false
const ytQueue: (() => void)[] = []

function loadYtApi() {
  if (typeof window === 'undefined') return
  if (window.YT?.Player) { ytApiReady = true; return }
  const prev = window.onYouTubeIframeAPIReady
  window.onYouTubeIframeAPIReady = () => {
    prev?.()
    ytApiReady = true
    console.info('[yt] iframe API ready')
    ytQueue.forEach(cb => cb())
    ytQueue.length = 0
  }
  if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
    console.info('[yt] injecting iframe_api script')
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(s)
  }
}

function whenYtReady(cb: () => void) {
  if (ytApiReady && window.YT?.Player) { cb(); return }
  ytQueue.push(cb)
  loadYtApi()
}

function postCommand(iframe: HTMLIFrameElement | null, func: 'playVideo' | 'pauseVideo') {
  if (!iframe?.contentWindow) return false
  try {
    iframe.contentWindow.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      '*',
    )
    return true
  } catch {
    return false
  }
}

function invoke(
  player: YTPlayer | null,
  iframe: HTMLIFrameElement | null,
  method: 'playVideo' | 'pauseVideo',
): 'player' | 'postmessage' | 'none' {
  if (player) {
    const fn = (player as unknown as Record<string, unknown>)[method]
    if (typeof fn === 'function') {
      try {
        ;(fn as () => void).call(player)
        return 'player'
      } catch {
        /* fall through to postMessage */
      }
    }
  }
  return postCommand(iframe, method) ? 'postmessage' : 'none'
}

// ─────────────────────────────────────────────────────────────────────────────
const IFRAME_ALLOW =
  'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'

/** How long a song may take to start before the play button shows. */
const START_MS = 3500

/** Next lets the song fade away. */
const FADE_OUT_MS = 800

/** The page stays silent until its first click, also where the browser would allow sound. */
let clickedHere = false
if (typeof window !== 'undefined') window.addEventListener('click', () => { clickedHere = true }, { capture: true, once: true })
const mayPlay = () => navigator.userActivation?.hasBeenActive ?? clickedHere

interface Props {
  videoId: string
  startAtMs?: number
  albumArt?: string
  /** Increment to force a reload of the same videoId (e.g. retry after transient error) */
  generation?: number
  onEnded?: () => void
  onPlayerError?: (errorCode: number) => void
  onPlaybackStarted?: () => void
}

export type YoutubePlayerHandle = {
  /** Done at once when nothing is heard, or when asked again before the end. */
  fadeOut: () => Promise<void>
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  play: () => void
  pause: () => void
  seek: (ms: number) => void
}

function buildEmbedSrc(videoId: string, startSec: number, autoplay: boolean): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const start = Math.max(0, Math.floor(startSec))
  // The player has its own full screen, with Next in it. An iPhone only allows YouTube's.
  const fs = typeof document !== 'undefined' && document.fullscreenEnabled ? 0 : 1
  return (
    `https://www.youtube.com/embed/${encodeURIComponent(videoId)}` +
    `?autoplay=${autoplay ? 1 : 0}&playsinline=1&fs=${fs}&enablejsapi=1&start=${start}&origin=${encodeURIComponent(origin)}`
  )
}

const YoutubePlayer = forwardRef<YoutubePlayerHandle, Props>(function YoutubePlayer(
  { videoId, startAtMs = 0, albumArt, generation = 0, onEnded, onPlayerError, onPlaybackStarted },
  ref
) {
  const t = useT()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const ytPlayerRef = useRef<YTPlayer | null>(null)
  const wrapperCreatedRef = useRef(false)
  const errorFiredRef = useRef(false)
  const pendingPlayRef = useRef(false)
  const didSeekToZeroOnPlayRef = useRef(false)
  const hasStartedPlayingRef = useRef(false)
  const iframeCurrentTimeRef = useRef(0)
  const loadedVideoIdRef = useRef<string | null>(null)
  const loadedGenerationRef = useRef(-1)
  const startAtMsRef = useRef(startAtMs)
  startAtMsRef.current = startAtMs
  const onEndedRef = useRef(onEnded)
  const onErrorRef = useRef(onPlayerError)
  const onPlaybackStartedRef = useRef(onPlaybackStarted)
  onEndedRef.current = onEnded
  onErrorRef.current = onPlayerError
  onPlaybackStartedRef.current = onPlaybackStarted

  const [blocked, setBlocked] = useState(false)
  const [showPoster, setShowPoster] = useState(true)
  const posterTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const playbackStartedFiredRef = useRef(false)
  /** The song is ready but stays silent until someone asks for it. */
  const waitingRef = useRef(false)
  /** The volume to come back to after a fade. */
  const levelRef = useRef<number | null>(null)
  const fadedAtRef = useRef(0)
  /** Ends the fade that is going on. */
  const endFadeRef = useRef<(() => void) | null>(null)
  const fadeOut = useCallback(async () => {
    if (endFadeRef.current) return endFadeRef.current()
    const player = ytPlayerRef.current
    let volume = 0
    try { if (player?.getPlayerState() === 1) volume = levelRef.current ?? player.getVolume() } catch {}
    if (!player || !volume) return
    levelRef.current = volume
    const began = Date.now()
    await new Promise<void>(done => {
      const timer = setInterval(() => {
        const left = Math.max(0, 1 - (Date.now() - began) / FADE_OUT_MS)
        try { player.setVolume(Math.round(volume * left)) } catch {}
        if (!left) endFadeRef.current?.()
      }, 40)
      endFadeRef.current = () => {
        clearInterval(timer)
        endFadeRef.current = null
        fadedAtRef.current = Date.now()
        done()
      }
    })
  }, [])
  const restoreVolume = useCallback(() => {
    if (levelRef.current === null || endFadeRef.current) return
    try { ytPlayerRef.current?.setVolume(levelRef.current) } catch { return }
    levelRef.current = null
  }, [])
  const start = useCallback(() => {
    if (waitingRef.current) {
      waitingRef.current = false
      if (startAtMsRef.current > 0) {
        try { ytPlayerRef.current?.seekTo(startAtMsRef.current / 1000, true) } catch {}
      }
    }
    const via = invoke(ytPlayerRef.current, iframeRef.current, 'playVideo')
    console.info('[yt] play', { via, hasPlayer: Boolean(ytPlayerRef.current) })
    if (via !== 'player') pendingPlayRef.current = true
  }, [])

  /** Buffering is not playing: YouTube buffers and then reports error 150 for videos it refuses. */
  const noteBuffering = useCallback(() => {
    hasStartedPlayingRef.current = true
  }, [])

  const reportError = useCallback((code: number) => {
    if (errorFiredRef.current) return
    errorFiredRef.current = true
    if (loadedVideoIdRef.current) recordPlayback(loadedVideoIdRef.current, false, code)
    onErrorRef.current?.(code)
  }, [])

  const confirmPlaybackStarted = useCallback((source: string, t?: number) => {
    // A resumed video reports its start offset as the current time before it has played anything.
    if (typeof t === 'number' && t <= startAtMsRef.current / 1000 + 0.25) return
    if (errorFiredRef.current) return
    hasStartedPlayingRef.current = true
    if (typeof t === 'number' && t > 0) iframeCurrentTimeRef.current = t
    setBlocked(prev => {
      if (prev) console.info('[yt] playback confirmed — clearing overlay', { source, t })
      return false
    })
    if (!posterTimerRef.current) {
      posterTimerRef.current = setTimeout(() => setShowPoster(false), 1500)
    }
    if (!playbackStartedFiredRef.current) {
      playbackStartedFiredRef.current = true
      if (loadedVideoIdRef.current) recordPlayback(loadedVideoIdRef.current, true)
      onPlaybackStartedRef.current?.()
    }
  }, [])

  const normalizedId = useMemo(() => extractYoutubeVideoIdLoose(videoId) ?? null, [videoId])

  // Initial iframe src — set once, then loadVideoById takes over
  const initialSrcRef = useRef<string | null>(null)
  if (initialSrcRef.current === null && normalizedId) {
    const startSec = Math.max(0, Math.floor(startAtMs / 1000))
    waitingRef.current = !mayPlay()
    initialSrcRef.current = buildEmbedSrc(normalizedId, startSec, !waitingRef.current)
  }

  // Create the YT.Player wrapper once and set up long-lived listeners.
  // The iframe stays mounted for the component's entire lifetime.
  useEffect(() => {
    if (wrapperCreatedRef.current) return
    wrapperCreatedRef.current = true

    const pollTimer = setInterval(() => {
      // Never leave a song playing in silence.
      if (Date.now() - fadedAtRef.current > 1500) restoreVolume()
      const iframeT = iframeCurrentTimeRef.current
      if (iframeT > 0) {
        confirmPlaybackStarted('infoDelivery-poll', iframeT)
        return
      }
      const p = ytPlayerRef.current
      if (!p) return
      let t = 0
      try {
        t = typeof p.getCurrentTime === 'function' ? p.getCurrentTime() : 0
      } catch { return }
      if (t > 0) confirmPlaybackStarted('api-poll', t)
    }, 500)

    whenYtReady(() => {
      if (!iframeRef.current || !window.YT?.Player) return
      const player = new window.YT.Player(iframeRef.current, {
        events: {
          onReady: e => {
            ytPlayerRef.current = e.target
            // Seeking would start it.
            if (waitingRef.current) return
            try {
              const s = e.target.getPlayerState()
              const resumeSec = Math.max(0, startAtMsRef.current / 1000)
              try { e.target.seekTo(resumeSec > 0 ? resumeSec : 0, true) } catch {}
              console.info('[yt] onReady', { state: s, pending: pendingPlayRef.current, resumeSec })
              if (s === 1) confirmPlaybackStarted('onReady', undefined)
              if (s === 3) noteBuffering()
              if (pendingPlayRef.current || s === -1 || s === 2 || s === 5) {
                pendingPlayRef.current = false
                e.target.playVideo()
              }
            } catch (err) {
              console.warn('[yt] onReady play failed', err)
            }
          },
          onStateChange: e => {
            console.info('[yt] state', e.data)
            // The song that faded has stopped, and the next one is on its way.
            restoreVolume()
            if (e.data === 1) confirmPlaybackStarted('onStateChange', undefined)
            if (e.data === 3) noteBuffering()
            const resumeSec = Math.max(0, startAtMsRef.current / 1000)
            if (e.data === 1 && !didSeekToZeroOnPlayRef.current && resumeSec <= 0) {
              didSeekToZeroOnPlayRef.current = true
              const p = ytPlayerRef.current
              try {
                const t = p?.getCurrentTime?.() ?? 0
                if (t > 1.5) {
                  console.info('[yt] detected resume offset, snapping to 0', { t })
                  p?.seekTo?.(0, true)
                }
              } catch {}
            }
            if (e.data === 0) onEndedRef.current?.()
          },
          onError: e => {
            console.warn('[yt] onError', e.data)
            if (e.data === 5) {
              setBlocked(true)
            } else {
              reportError(e.data)
            }
          },
        },
      })
      ytPlayerRef.current = player
    })

    const handleMessage = (evt: MessageEvent) => {
      if (!iframeRef.current || evt.source !== iframeRef.current.contentWindow) return
      try {
        const msg = JSON.parse(typeof evt.data === 'string' ? evt.data : JSON.stringify(evt.data))
        if (msg?.event === 'infoDelivery') {
          const info = msg.info as { currentTime?: number } | undefined
          const t = typeof info?.currentTime === 'number' ? info.currentTime : 0
          if (t > 0) confirmPlaybackStarted('infoDelivery', t)
        } else if (msg?.event === 'onStateChange') {
          const state = Number(msg.info)
          if (state === 1) confirmPlaybackStarted('postMessage-state', undefined)
          if (state === 3) noteBuffering()
        } else if (msg?.event === 'onError') {
          const code = Number(msg.info)
          console.info('[yt] postMessage onError', code)
          if (code === 5) {
            setBlocked(true)
          } else {
            reportError(code)
          }
        }
      } catch {}
    }
    window.addEventListener('message', handleMessage)

    return () => {
      clearInterval(pollTimer)
      window.removeEventListener('message', handleMessage)
    }
  }, [confirmPlaybackStarted, noteBuffering, reportError, restoreVolume])

  // Load new video when videoId or generation changes.
  // First load is handled by the iframe's initial src attribute.
  // Subsequent loads use loadVideoById() — no new iframe, no new embed request.
  useEffect(() => {
    if (!normalizedId) return

    const isFirstLoad = loadedVideoIdRef.current === null
    const isSameVideo = loadedVideoIdRef.current === normalizedId && loadedGenerationRef.current === generation

    loadedVideoIdRef.current = normalizedId
    loadedGenerationRef.current = generation
    if (!isSameVideo) noteEmbedLoad()

    if (isFirstLoad) {
      console.info('[yt] first load', { normalizedId })
      return
    }

    if (isSameVideo) return

    // Another song was picked while this one was fading.
    endFadeRef.current?.()

    // Reset per-track state
    errorFiredRef.current = false
    hasStartedPlayingRef.current = false
    iframeCurrentTimeRef.current = 0
    didSeekToZeroOnPlayRef.current = false
    playbackStartedFiredRef.current = false
    pendingPlayRef.current = false
    waitingRef.current = !mayPlay()
    setBlocked(false)
    setShowPoster(true)
    if (posterTimerRef.current) { clearTimeout(posterTimerRef.current); posterTimerRef.current = undefined }

    const startSec = Math.max(0, Math.floor(startAtMsRef.current / 1000))
    const player = ytPlayerRef.current

    if (player && typeof player.loadVideoById === 'function') {
      console.info('[yt] loadVideoById', normalizedId, { startSec, generation })
      if (waitingRef.current) player.cueVideoById({ videoId: normalizedId, startSeconds: startSec })
      else player.loadVideoById({ videoId: normalizedId, startSeconds: startSec })
    } else {
      console.info('[yt] fallback: updating iframe src', normalizedId)
      if (iframeRef.current) {
        iframeRef.current.src = buildEmbedSrc(normalizedId, startSec, !waitingRef.current)
      }
    }
  }, [normalizedId, generation])

  // Offer a play button when the song doesn't start by itself.
  useEffect(() => {
    if (!normalizedId) return
    const since = Date.now()
    const timer = setInterval(() => {
      if (playbackStartedFiredRef.current || errorFiredRef.current) return clearInterval(timer)
      if (!waitingRef.current && Date.now() - since < START_MS) return
      let state = -1
      try { state = ytPlayerRef.current?.getPlayerState?.() ?? -1 } catch {}
      // Still loading.
      if (!waitingRef.current && state === 3) return
      clearInterval(timer)
      setBlocked(true)
    }, 250)
    return () => clearInterval(timer)
  }, [normalizedId, generation])

  // Tab-return recovery
  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) return
      const p = ytPlayerRef.current
      if (!p) return
      let state = -1
      try { state = typeof p.getPlayerState === 'function' ? p.getPlayerState() : -1 } catch {}
      if (state === 1 || state === 3) return
      if (state === -1 && (hasStartedPlayingRef.current || iframeCurrentTimeRef.current > 0)) return
      if (state !== 2 && state !== 0 && state !== 5) return
      console.info('[yt] visibility return — player not playing, showing overlay', { state })
      setBlocked(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  useImperativeHandle(ref, () => ({
    fadeOut,
    getCurrentTime: () => {
      if (waitingRef.current) return startAtMsRef.current / 1000
      try { return ytPlayerRef.current?.getCurrentTime() ?? 0 } catch { return 0 }
    },
    getDuration: () => {
      try { return ytPlayerRef.current?.getDuration() ?? 0 } catch { return 0 }
    },
    getPlayerState: () => {
      if (waitingRef.current) return -1
      try { return ytPlayerRef.current?.getPlayerState() ?? -1 } catch { return -1 }
    },
    play: () => {
      if (waitingRef.current && !mayPlay()) return
      start()
    },
    pause: () => {
      const via = invoke(ytPlayerRef.current, iframeRef.current, 'pauseVideo')
      console.info('[yt] handle.pause', { via, hasPlayer: Boolean(ytPlayerRef.current) })
    },
    seek: (ms: number) => {
      if (waitingRef.current && !mayPlay()) return
      waitingRef.current = false
      try { ytPlayerRef.current?.seekTo(ms / 1000, true) } catch {}
    },
  }), [start, fadeOut])

  if (!normalizedId) {
    return (
      <div className="absolute inset-0 z-[6] flex items-center justify-center bg-zinc-950 text-zinc-500 text-sm px-4 text-center">
        Invalid or missing YouTube video id
      </div>
    )
  }

  return (
    <div className="absolute inset-0 z-[6]">
      <iframe
        ref={iframeRef}
        title="YouTube video player"
        src={initialSrcRef.current || ''}
        allow={IFRAME_ALLOW}
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="absolute inset-0 h-full w-full border-0"
      />
      {albumArt && showPoster && (
        <div
          className="absolute inset-0 z-[7] pointer-events-none transition-opacity duration-700"
          style={{
            backgroundImage: `url(${albumArt})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}
      {blocked && (
        <button
          type="button"
          aria-label={t('Play')}
          className="group absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/30"
          onClick={e => {
            // The panel around the video plays and pauses too.
            e.stopPropagation()
            start()
            setBlocked(false)
            // If that wasn't enough, uncover YouTube's own play button.
            const id = loadedVideoIdRef.current
            setTimeout(() => {
              if (loadedVideoIdRef.current === id && !playbackStartedFiredRef.current) setShowPoster(false)
            }, 3000)
          }}
        >
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-black/70 ring-2 ring-white transition-transform group-hover:scale-110">
            <svg viewBox="0 0 24 24" aria-hidden className="ml-1.5 h-10 w-10 fill-white"><path d="M6 4l14 8-14 8z" /></svg>
          </span>
        </button>
      )}
    </div>
  )
})

export default YoutubePlayer
