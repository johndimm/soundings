'use client'

import { usePathname } from 'next/navigation'

const LIGHT_PAGES = ['/browse', '/ratings', '/guide', '/playback-log', '/requests', '/channels', '/status', '/map', '/connections', '/journal', '/prompt']

/** Matches the page above it: white on the white pages, black elsewhere. */
export default function SiteFooter() {
  const pathname = usePathname()
  const light = LIGHT_PAGES.some(p => pathname === p || pathname.startsWith(`${p}/`))
  return (
    <footer
      className={`w-full border-t py-4 text-center text-xs text-zinc-500 ${
        light ? 'border-zinc-200 bg-white' : 'border-zinc-800 bg-zinc-950'
      }`}
    >
      <a href="https://johndimm.org">© 2026 John Dimm</a>
    </footer>
  )
}
