import type fr from './fr'
import type { Lang } from '../lang'

/** Every English text on screen, in another language. French has them all, and the others must have the same. */
export type Words = Record<keyof typeof fr, string>

/** Each is loaded only by those who read it. */
const LOAD: Record<Exclude<Lang, 'en'>, () => Promise<{ default: Words }>> = {
  es: () => import('./es'),
  fr: () => import('./fr'),
  ja: () => import('./ja'),
  'zh-Hans': () => import('./zh-Hans'),
  'zh-Hant': () => import('./zh-Hant'),
}
export const loadWords = async (lang: Lang): Promise<Words | null> => (lang === 'en' ? null : (await LOAD[lang]()).default)
