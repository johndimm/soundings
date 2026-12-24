'use client'

import { useEffect } from 'react'
import { TEXT_SIZES, applyTextSize, readTextSize } from '@/app/lib/textSize'

const spread = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

/**
 * Pinching changes the text size, in both directions, so the page always fits the screen.
 * The browser can't do this itself: a page that already fits has no zoom level below 1.
 * `touch-action` in globals.css turns the browser's own pinch off.
 */
export default function PinchTextSize() {
  useEffect(() => {
    let start: { spread: number; size: number } | null = null
    let current = 0
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) { start = null; return }
      current = readTextSize()
      start = { spread: spread(e.touches), size: current }
    }
    const onMove = (e: TouchEvent) => {
      // defaultPrevented: something under the fingers (a map) handles its own pinch.
      if (!start || e.touches.length !== 2 || e.defaultPrevented || start.spread < 1) return
      const wanted = (start.size * spread(e.touches)) / start.spread
      const size = TEXT_SIZES.reduce((a, b) => (Math.abs(b - wanted) < Math.abs(a - wanted) ? b : a))
      if (size !== current) {
        current = size
        // Keep the video where it is while the channels above it grow or shrink.
        const video = location.pathname.startsWith('/player') ? document.querySelector('[data-guide=album-panel]') : null
        const top = video?.getBoundingClientRect().top ?? 0
        applyTextSize(size)
        if (video) window.scrollBy(0, video.getBoundingClientRect().top - top)
      }
    }
    const onEnd = () => { start = null }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchmove', onMove, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onEnd)
    }
  }, [])
  return null
}
