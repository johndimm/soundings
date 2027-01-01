'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { LANGS, LANG_COOKIE, makeT, type Lang, type T } from '@/app/lib/lang'
import { loadWords, type Words } from '@/app/lib/words'

const LanguageContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: T }>({ lang: 'en', setLang: () => {}, t: makeT('en', null) })

/** `first` and its words come from the server, which has already written the page in it. */
export function LanguageProvider({ first, firstWords, children }: { first: Lang; firstWords: Words | null; children: ReactNode }) {
  const [now, show] = useState({ lang: first, words: firstWords })
  const value = useMemo(() => ({
    lang: now.lang,
    t: makeT(now.lang, now.words),
    // The page isn't asked of the server again: that could reload it and stop the song.
    setLang: (lang: Lang) => {
      document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
      loadWords(lang).then(words => {
        document.documentElement.lang = lang
        show({ lang, words })
      }).catch(() => {})
    },
  }), [now])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)
/** Turns the English text of a button or label into the chosen language. */
export const useT = () => useContext(LanguageContext).t

/** `value` and `onChoose`: for a page that is in one language whatever was chosen. */
export function LanguagePicker({ className = '', value, onChoose }: { className?: string; value?: Lang; onChoose?: () => void }) {
  const { lang, setLang } = useLanguage()
  return (
    <select
      value={value ?? lang}
      onChange={e => { setLang(e.target.value as Lang); onChoose?.() }}
      // In a word that most will know.
      aria-label="Language"
      className={`cursor-pointer rounded border border-zinc-600 bg-zinc-900 text-zinc-200 scheme-dark ${className}`}
    >
      {Object.entries(LANGS).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
    </select>
  )
}
