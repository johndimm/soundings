'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/app/components/Language'
import { LANG_COOKIE, type Lang } from '@/app/lib/lang'

/** Someone sent here with a browser in another language gets the app in this one too, unless they chose one before. */
export default function ChooseLanguage({ lang }: { lang: Lang }) {
  const { lang: now, setLang } = useLanguage()
  const router = useRouter()
  const before = useRef(now)
  useEffect(() => {
    if (now !== lang) {
      // Another was chosen in the menu while reading: on to Help in that one.
      if (before.current !== now) router.replace('/guide')
      else if (!document.cookie.includes(`${LANG_COOKIE}=`)) setLang(lang)
    }
    before.current = now
  })
  return null
}
