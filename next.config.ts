import type { NextConfig } from 'next'

/** Constellations server the browser calls. The VITE names are older ones, still accepted. */
const constellationsUrl =
  process.env.NEXT_PUBLIC_CONSTELLATIONS_URL ||
  process.env.NEXT_PUBLIC_VITE_CACHE_URL ||
  process.env.VITE_CACHE_URL ||
  process.env.VITE_CACHE_API_URL ||
  ''

/** Ensures .env.local values are visible to server + client bundles after `next dev` / `next build`. */
const nextConfig: NextConfig = {
  transpilePackages: ['@johndimm/constellations'],
  experimental: {
    // Otherwise dev hydration waits on the HMR WebSocket, and a stalled socket gives a silent blank page.
    reactDebugChannel: false,
    // Pages fetched in advance by the header links stay usable all day. Asking the server again after a
    // deploy makes Next.js reload the whole page, which interrupts the song.
    staleTimes: { static: 24 * 60 * 60 },
  },
  // `npm run dev` prints this address, but YouTube refuses most videos on pages opened there.
  async redirects() {
    return [{
      source: '/:path*',
      has: [{ type: 'host', value: '127\\.0\\.0\\.1' }],
      destination: 'http://localhost:8000/:path*',
      permanent: false,
    }]
  },
  env: {
    // Never put API keys here: these values are compiled into scripts every visitor can read.
    VITE_AI_PROVIDER: process.env.VITE_AI_PROVIDER || process.env.NEXT_PUBLIC_VITE_AI_PROVIDER || '',
    NEXT_PUBLIC_CONSTELLATIONS_URL: constellationsUrl,
    // Name read by @johndimm/constellations 1.0.x; drop after upgrading the package.
    NEXT_PUBLIC_VITE_CACHE_URL: constellationsUrl,
    YOUTUBE_RESOLVE_TEST: process.env.YOUTUBE_RESOLVE_TEST ?? '',
    NEXT_PUBLIC_YOUTUBE_RESOLVE_TEST: process.env.NEXT_PUBLIC_YOUTUBE_RESOLVE_TEST ?? '',
    /** Server: opt-in extra videos.list after search (see app/lib/youtube.ts). */
    YOUTUBE_EMBED_CHECK: process.env.YOUTUBE_EMBED_CHECK ?? '',
    YOUTUBE_SKIP_VIDEOS_LIST: process.env.YOUTUBE_SKIP_VIDEOS_LIST ?? '',
  },
}

export default nextConfig
