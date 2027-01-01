import { FRENCH } from './french'

/** The languages the app speaks. Names of songs, sets and artists, and the notes about them, stay as they are. */
export const LANGS = { en: 'English', fr: 'Français' } as const
export type Lang = keyof typeof LANGS
export const LANG_COOKIE = 'soundings-lang'

const isLang = (v: string | undefined): v is Lang => !!v && v in LANGS

/** What someone chose, or else the first language their browser asks for that we have. */
export function langFor(chosen: string | undefined, accepts: string | null): Lang {
  if (isLang(chosen)) return chosen
  const asked = (accepts ?? '').split(',').map(part => {
    const [tag, ...rest] = part.trim().toLowerCase().split(';')
    return { lang: tag.split('-')[0], q: Number(rest.find(r => r.trim().startsWith('q='))?.split('=')[1] ?? 1) }
  })
  return asked.filter(a => a.q > 0).sort((a, b) => b.q - a.q).map(a => a.lang).find(isLang) ?? 'en'
}

export type T = {
  /** The text in the chosen language. `{name}` is replaced; `|` and what follows tells the same English words apart. */
  (english: string, values?: Record<string, string | number>): string
  lang: Lang
  /** A number with its thousands marked the way the language does. */
  n: (value: number) => string
}

const makeT = (lang: Lang): T => {
  const t = (english: string, values: Record<string, string | number> = {}) =>
    ((lang === 'fr' && FRENCH[english]) || english.split('|')[0])
      .replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all))
  return Object.assign(t, { lang, n: (value: number) => value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US') })
}
export const TRANSLATORS: Record<Lang, T> = { en: makeT('en'), fr: makeT('fr') }
