'use client'

const VALIDATE_TIMEOUT_MS = 4000

/**
 * Test whether a YouTube video can actually be embedded by loading it in a
 * hidden muted iframe and listening for the IFrame API's postMessage events.
 * Returns true if the video starts playing, false if it errors or times out.
 *
 * This is the only reliable embeddability check — oEmbed and videos.list both
 * return false positives for geo-restricted, age-gated, and silently blocked videos.
 */
export function validateYouTubeEmbed(videoId: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let settled = false
    const settle = (ok: boolean) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(ok)
    }

    const iframe = document.createElement('iframe')
    iframe.style.cssText =
      'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;border:0'
    iframe.allow = 'autoplay'
    iframe.src =
      `https://www.youtube.com/embed/${encodeURIComponent(videoId)}` +
      `?autoplay=1&mute=1&enablejsapi=1&playsinline=1`

    const timer = setTimeout(() => settle(false), VALIDATE_TIMEOUT_MS)

    const handleMessage = (evt: MessageEvent) => {
      if (!iframe.contentWindow || evt.source !== iframe.contentWindow) return
      try {
        const raw = typeof evt.data === 'string' ? evt.data : JSON.stringify(evt.data)
        const msg = JSON.parse(raw) as {
          event?: string
          info?: unknown
        }
        if (msg.event === 'onError') {
          settle(false)
        } else if (msg.event === 'onStateChange') {
          const state = Number(msg.info)
          // 1 = playing, 3 = buffering — video is alive
          if (state === 1 || state === 3) settle(true)
        } else if (msg.event === 'infoDelivery') {
          const info = msg.info as { currentTime?: number } | undefined
          if (typeof info?.currentTime === 'number' && info.currentTime > 0) {
            settle(true)
          }
        }
      } catch {}
    }

    const cleanup = () => {
      clearTimeout(timer)
      window.removeEventListener('message', handleMessage)
      try { iframe.remove() } catch {}
    }

    window.addEventListener('message', handleMessage)
    document.body.appendChild(iframe)
  })
}

/**
 * Validate a batch of video IDs sequentially, returning only the ones that
 * can actually be embedded. Preserves order.
 */
export async function filterEmbeddableVideos<T extends { videoId?: string; id?: string }>(
  items: T[],
): Promise<T[]> {
  const results: T[] = []
  for (const item of items) {
    const vid = item.videoId ?? item.id
    if (!vid) continue
    const ok = await validateYouTubeEmbed(vid)
    if (ok) {
      results.push(item)
    } else {
      console.info(`[yt-validate] ${vid} failed embed check — skipping`)
    }
  }
  return results
}
