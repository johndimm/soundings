'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { LANGS, LANG_COOKIE, TRANSLATORS, type Lang } from '@/app/lib/lang'

const LanguageContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({ lang: 'en', setLang: () => {} })

/** `first` comes from the server, which has already written the page in it. */
export function LanguageProvider({ first, children }: { first: Lang; children: ReactNode }) {
  const [lang, show] = useState(first)
  // Nothing is asked of the server: that could reload the page and stop the song.
  const setLang = (next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    document.documentElement.lang = next
    show(next)
  }
  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
/** Turns the English text of a button or label into the chosen language. */
export const useT = () => TRANSLATORS[useContext(LanguageContext).lang]

export function LanguagePicker({ className = '' }: { className?: string }) {
  const { lang, setLang } = useLanguage()
  return (
    <select
      value={lang}
      onChange={e => setLang(e.target.value as Lang)}
      aria-label="Language / Langue"
      className={`cursor-pointer rounded border border-zinc-600 bg-zinc-900 text-zinc-200 scheme-dark ${className}`}
    >
      {Object.entries(LANGS).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
    </select>
  )
}
