'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

let asked: { page: string; what: URLSearchParams } | null = null

/**
 * Tells a page what to show, just before opening it. In its address this would make it a page that wasn't fetched in
 * advance: Next.js then asks the server, and after a deploy it reloads everything, which stops the song.
 */
export function askPage(page: string, what: Record<string, string>) {
  asked = { page, what: new URLSearchParams(what) }
}

/** The same, without what is in the address. */
export function useAskedFor(page: string): URLSearchParams | null {
  const [what] = useState(() => (asked?.page === page ? asked.what : null))
  useEffect(() => { asked = null }, [])
  return what
}

/** What this page was asked to show when it opened, by askPage or in its address. */
export function useAsked(page: string): URLSearchParams {
  const params = useSearchParams()
  const [what] = useState(() => (asked?.page === page ? asked.what : new URLSearchParams(params)))
  useEffect(() => { asked = null }, [])
  return what
}
