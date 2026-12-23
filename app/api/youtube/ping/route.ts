import { NextResponse } from 'next/server'
import {
  isYouTubeQuotaExceeded,
  getYouTubeQuotaWaitMs,
  getYouTubeSearchesRemaining,
  getYouTubeQuotaStatus,
  probeYouTubeQuotaWhenBackoffActive,
  probeYouTubeApiCheap,
} from '@/app/lib/youtube'

export async function GET() {
  if (getYouTubeQuotaStatus().googleBackoffActive) {
    await probeYouTubeQuotaWhenBackoffActive()
  }

  if (isYouTubeQuotaExceeded()) {
    return NextResponse.json({
      ok: false,
      quotaExceeded: true,
      retryAfterMs: getYouTubeQuotaWaitMs(),
      searchesRemaining: getYouTubeSearchesRemaining(),
      message: 'YouTube quota exceeded (server backoff — see Status for search count)',
    })
  }

  // Verify the API key works with videos.list (1 credit) instead of search.list (100 credits).
  const probe = await probeYouTubeApiCheap()
  if (!probe.googleAvailable) {
    return NextResponse.json({
      ok: false,
      quotaExceeded: probe.reason === 'quotaExceeded' || probe.reason === 'dailyLimitExceeded',
      retryAfterMs: getYouTubeQuotaWaitMs(),
      searchesRemaining: getYouTubeSearchesRemaining(),
      message: `YouTube API unavailable: ${probe.reason ?? 'unknown'}`,
    })
  }

  return NextResponse.json({
    ok: true,
    quotaExceeded: false,
    searchesRemaining: getYouTubeSearchesRemaining(),
    message: 'YouTube is responding normally',
  })
}
