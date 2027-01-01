'use client'

import { useEffect } from 'react'
import { useLanguage } from '@/app/components/Language'
import { LANG_COOKIE } from '@/app/lib/lang'

/** Someone sent here with a browser in another language gets the app in French too, unless they chose one before. */
export default function ChooseFrench() {
  const { lang, setLang } = useLanguage()
  useEffect(() => {
    if (lang !== 'fr' && !document.cookie.includes(`${LANG_COOKIE}=`)) setLang('fr')
  })
  return null
}
