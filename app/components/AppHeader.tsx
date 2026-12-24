'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

const NAV_LINKS = [
  { href: '/player', label: 'Player' },
  { href: '/browse', label: 'Browse' },
  { href: '/ratings', label: 'History' },
  { href: '/settings', label: 'Settings' },
  { href: '/guide', label: 'Help' },
]

const TEXT_SIZE_KEY = 'earprint-text-size'
const SIZES = [75, 87, 100, 115, 130]
const DEFAULT_SIZE = 100

interface AppHeaderProps {
  ytSearchesRemaining?: number | null
}

export default function AppHeader({ ytSearchesRemaining }: AppHeaderProps) {
  const pathname = usePathname()
  const isPlayer = pathname.startsWith('/player')
  const [textSize, setTextSize] = useState(DEFAULT_SIZE)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TEXT_SIZE_KEY)
      if (saved) {
        const size = Number(saved)
        if (SIZES.includes(size)) {
          setTextSize(size)
          document.documentElement.style.fontSize = `${size}%`
        }
      }
    } catch {}
  }, [])

  const changeSize = useCallback((delta: number) => {
    setTextSize(prev => {
      const idx = SIZES.indexOf(prev)
      const next = SIZES[Math.max(0, Math.min(SIZES.length - 1, idx + delta))]
      document.documentElement.style.fontSize = `${next}%`
      try { localStorage.setItem(TEXT_SIZE_KEY, String(next)) } catch {}
      return next
    })
  }, [])

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + '/')

  const linkClass = (href: string) => {
    const active = isActive(href)
    if (active) {
      return isPlayer ? 'bg-zinc-700 text-white' : 'bg-zinc-100 text-zinc-900'
    }
    return isPlayer
      ? 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
      : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
  }

  return (
    <header
      className={`sticky top-0 z-40 w-full min-w-0 shrink-0 border-b ${
        isPlayer ? 'border-zinc-800 bg-black/95' : 'border-zinc-200 bg-white/95'
      }`}
    >
      <div
        className={`mx-auto flex h-11 min-w-0 items-stretch px-3 sm:px-4 lg:px-8 ${
          isPlayer ? 'max-w-[min(100%,90rem)]' : 'max-w-[800px]'
        }`}
      >
        <div
          className={`sticky left-0 z-20 flex shrink-0 items-center gap-1.5 self-center border-r py-1 pr-2 sm:pr-3 ${
            isPlayer
              ? 'border-zinc-800 bg-black/95 shadow-[6px_0_12px_rgba(0,0,0,0.45)]'
              : 'border-zinc-200 bg-white/95 shadow-[6px_0_12px_rgba(0,0,0,0.06)]'
          }`}
        >
          <span
            className={`hidden text-sm font-bold tracking-tight whitespace-nowrap sm:inline ${
              isPlayer ? 'text-zinc-100' : 'text-zinc-900'
            }`}
          >
            Soundings
          </span>
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max min-h-11 items-center gap-1 pl-2 pr-1">
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${linkClass(href)}`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div
          className={`sticky right-0 z-20 flex shrink-0 items-center self-center gap-2 border-l py-1 pl-2 sm:pl-3 sm:gap-3 ${
            isPlayer
              ? 'border-zinc-800 bg-black/95 shadow-[-6px_0_12px_rgba(0,0,0,0.45)]'
              : 'border-zinc-200 bg-white/95 shadow-[-6px_0_12px_rgba(0,0,0,0.06)]'
          }`}
        >
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => changeSize(-1)} disabled={textSize <= SIZES[0]}
              className={`px-1.5 py-0.5 text-xs font-bold rounded transition-colors ${
                isPlayer ? 'text-zinc-400 hover:text-white disabled:text-zinc-700' : 'text-zinc-400 hover:text-zinc-900 disabled:text-zinc-200'
              }`} aria-label="Decrease text size">A-</button>
            <button type="button" onClick={() => changeSize(1)} disabled={textSize >= SIZES[SIZES.length - 1]}
              className={`px-1.5 py-0.5 text-xs font-bold rounded transition-colors ${
                isPlayer ? 'text-zinc-400 hover:text-white disabled:text-zinc-700' : 'text-zinc-400 hover:text-zinc-900 disabled:text-zinc-200'
              }`} aria-label="Increase text size">A+</button>
          </div>
          {isPlayer && typeof ytSearchesRemaining === 'number' && (
            <div className="flex items-center gap-1 text-xs sm:text-sm">
              <span className={ytSearchesRemaining <= 100 ? 'text-amber-400 font-semibold' : 'text-zinc-400'}>
                {Math.max(0, 714 - ytSearchesRemaining).toLocaleString()}
              </span>
              <span className="text-zinc-500">/714</span>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
