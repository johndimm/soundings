import type { Words } from './words'

/** The languages the app speaks. Names of songs, sets and artists, and the notes about them, stay as they are. */
export const LANGS = { en: 'English', es: 'Español', fr: 'Français', ja: '日本語', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文' } as const
export type Lang = keyof typeof LANGS
export const LANG_COOKIE = 'soundings-lang'

/** How each writes its numbers. */
const NUMBERS: Record<Lang, string> = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', ja: 'ja-JP', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }

export const isLang = (v: string | undefined): v is Lang => !!v && v in LANGS

/** A browser's name for a language, such as fr-CA or zh-TW, as one of ours. */
function ours(tag: string): Lang | undefined {
  const [lang, ...rest] = tag.toLowerCase().split('-')
  if (lang === 'zh') return rest.some(r => ['hant', 'tw', 'hk', 'mo'].includes(r)) && !rest.includes('hans') ? 'zh-Hant' : 'zh-Hans'
  return isLang(lang) ? lang : undefined
}

/** What someone chose, or else the first language their browser asks for that we have. */
export function langFor(chosen: string | undefined, accepts: string | null): Lang {
  if (isLang(chosen)) return chosen
  const asked = (accepts ?? '').split(',').map(part => {
    const [tag, ...rest] = part.trim().split(';')
    return { lang: ours(tag), q: Number(rest.find(r => r.trim().startsWith('q='))?.split('=')[1] ?? 1) }
  })
  return asked.filter(a => a.lang && a.q > 0).sort((a, b) => b.q - a.q)[0]?.lang ?? 'en'
}

export type T = {
  /** The text in the chosen language. `{name}` is replaced; `|` and what follows tells the same English words apart. */
  (english: string, values?: Record<string, string | number>): string
  lang: Lang
  /** A number with its thousands marked the way the language does. */
  n: (value: number) => string
}

export function makeT(lang: Lang, words: Words | null): T {
  const t = (english: string, values: Record<string, string | number> = {}) =>
    ((words as Record<string, string> | null)?.[english] || english.split('|')[0])
      .replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all))
  return Object.assign(t, { lang, n: (value: number) => value.toLocaleString(NUMBERS[lang]) })
}
