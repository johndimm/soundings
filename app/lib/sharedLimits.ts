import { LOVED_STEPS, MOVES, PICTURES, VIDEO_KINDS, VIEW_STEPS } from './songFactNames'

const KNOWN = {
  views: VIEW_STEPS,
  loved: LOVED_STEPS,
  video: Object.values(VIDEO_KINDS),
  moves: Object.values(MOVES),
  picture: Object.values(PICTURES),
}

/**
 * The limits that travel with a share link, or undefined for a link from before they did.
 * Favorites stay behind: they are the sender's own, and nothing would fit for someone else.
 */
export function sharedLimits(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const year = (v: unknown) => (Number.isInteger(v) ? (v as number) : null)
  const chosen = (field: keyof typeof KNOWN) => {
    const v = r[field]
    return Array.isArray(v) ? KNOWN[field].filter(k => v.includes(k)) : []
  }
  return {
    low: year(r.low),
    high: year(r.high),
    honors: Array.isArray(r.honors) ? r.honors.filter((h): h is string => typeof h === 'string' && h.length <= 80).slice(0, 20) : [],
    views: chosen('views'),
    loved: chosen('loved'),
    video: chosen('video'),
    moves: chosen('moves'),
    picture: chosen('picture'),
  }
}
