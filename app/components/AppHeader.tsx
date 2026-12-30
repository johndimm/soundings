'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { isLightPage } from '@/app/lib/lightPages'
import { DEFAULT_TEXT_SIZE, TEXT_SIZES, TEXT_SIZE_EVENT, applyTextSize, readTextSize } from '@/app/lib/textSize'

const NAV_LINKS = [
  { href: '/player', label: 'Player' },
  { href: '/browse', label: 'Browse' },
  { href: '/map', label: 'Map' },
  { href: '/connections', label: 'Connections' },
  { href: '/ratings', label: 'History' },
  { href: '/guide', label: 'Help' },
]

export default function AppHeader() {
  const pathname = usePathname()
  /** The bar has the background of the page below it. */
  const isDark = !isLightPage(pathname)
  const [textSize, setTextSize] = useState(DEFAULT_TEXT_SIZE)

  useEffect(() => {
    const onChange = (e: Event) => setTextSize((e as CustomEvent<number>).detail)
    window.addEventListener(TEXT_SIZE_EVENT, onChange)
    applyTextSize(readTextSize())
    return () => window.removeEventListener(TEXT_SIZE_EVENT, onChange)
  }, [])

  // The green button of a Mac window: the system watches the top of the screen there, and clicks on it go wrong.
  useEffect(() => {
    const check = () => document.documentElement.classList.toggle(
      'full-screen', window.innerWidth >= 1024 && window.outerHeight >= window.screen.height)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const changeSize = (delta: number) => {
    const idx = TEXT_SIZES.indexOf(readTextSize())
    applyTextSize(TEXT_SIZES[Math.max(0, Math.min(TEXT_SIZES.length - 1, idx + delta))])
  }

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + '/')

  const linkClass = (href: string) => {
    const active = isActive(href)
    if (active) {
      return isDark ? 'bg-zinc-700 text-white' : 'bg-zinc-100 text-zinc-900'
    }
    return isDark
      ? 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
      : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
  }

  return (
    <header
      className={`sticky top-0 z-40 w-full min-w-0 shrink-0 border-b ${
        isDark ? 'border-zinc-800 bg-black/95' : 'border-zinc-200 bg-white/95'
      }`}
    >
      {/* Full width on every page, so the menu stays put when you go from one to another. */}
      <div className="flex h-[var(--bar)] min-w-0 items-stretch pt-[calc(var(--bar)-2.75rem)] px-1 sm:px-4 lg:px-8">
        <div
          className={`sticky left-0 z-20 hidden shrink-0 items-center gap-1.5 self-center sm:flex border-r py-1 pr-2 sm:pr-3 ${
            isDark
              ? 'border-zinc-800 bg-black/95 shadow-[6px_0_12px_rgba(0,0,0,0.45)]'
              : 'border-zinc-200 bg-white/95 shadow-[6px_0_12px_rgba(0,0,0,0.06)]'
          }`}
        >
          <span
            className={`text-sm font-bold tracking-tight whitespace-nowrap ${
              isDark ? 'text-zinc-100' : 'text-zinc-900'
            }`}
          >
            Soundings
          </span>
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max min-h-11 items-center sm:gap-1 sm:pl-2 sm:pr-1">
            {/* Only opened from Connections, but fetched with the others: after a deploy it would reload the page and stop the song. */}
            <Link href="/connections/ai" prefetch className="sr-only" aria-hidden tabIndex={-1} />
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                prefetch
                // A click that moves a little would drag the link instead of opening it.
                draggable={false}
                className={`shrink-0 rounded-lg px-[5px] py-1 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${linkClass(href)}`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div
          className={`sticky right-0 z-20 flex shrink-0 items-center self-center gap-2 border-l py-1 pl-1 sm:pl-3 sm:gap-3 ${
            isDark
              ? 'border-zinc-800 bg-black/95 shadow-[-6px_0_12px_rgba(0,0,0,0.45)]'
              : 'border-zinc-200 bg-white/95 shadow-[-6px_0_12px_rgba(0,0,0,0.06)]'
          }`}
        >
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => changeSize(-1)} disabled={textSize <= TEXT_SIZES[0]}
              className={`px-1.5 py-0.5 text-xs font-bold rounded transition-colors ${
                isDark ? 'text-zinc-400 hover:text-white disabled:text-zinc-700' : 'text-zinc-400 hover:text-zinc-900 disabled:text-zinc-200'
              }`} aria-label="Decrease text size">A-</button>
            <button type="button" onClick={() => changeSize(1)} disabled={textSize >= TEXT_SIZES[TEXT_SIZES.length - 1]}
              className={`px-1.5 py-0.5 text-xs font-bold rounded transition-colors ${
                isDark ? 'text-zinc-400 hover:text-white disabled:text-zinc-700' : 'text-zinc-400 hover:text-zinc-900 disabled:text-zinc-200'
              }`} aria-label="Increase text size">A+</button>
          </div>
        </div>
      </div>
    </header>
  )
}
