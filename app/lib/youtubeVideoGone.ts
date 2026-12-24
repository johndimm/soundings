/**
 * True only when YouTube says the video was removed, is private, or can't be embedded.
 * Rate limits and outages give false: the video may be fine. Uses oEmbed, which costs no quota.
 */
export async function isVideoGone(videoId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      { signal: AbortSignal.timeout(5000), cache: 'no-store' },
    )
    return [400, 401, 403, 404].includes(res.status)
  } catch {
    return false
  }
}
