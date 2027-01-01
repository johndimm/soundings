'use client'

import { usePathname } from 'next/navigation'
import { LanguagePicker } from './Language'
import { isLightPage } from '@/app/lib/lightPages'

/** Matches the page above it: white on the white pages, black elsewhere. */
export default function SiteFooter() {
  const pathname = usePathname()
  const light = isLightPage(pathname)
  return (
    <footer
      className={`w-full border-t py-4 text-center text-xs text-zinc-500 ${
        light ? 'border-zinc-200 bg-white' : 'border-zinc-800 bg-zinc-950'
      }`}
    >
      <a href="https://johndimm.org">© 2026 John Dimm</a>
      {/* On a phone the menu bar has no room for it. */}
      <LanguagePicker className="ml-4 min-h-[36px] px-2 text-sm sm:hidden" />
    </footer>
  )
}
