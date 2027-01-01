'use client'

import dynamic from 'next/dynamic'
import type { Lang } from '@/app/lib/lang'
import type { GuideText } from './Translated'

/** The page for a language whose words are in a file of their own. */
const page = (lang: Lang, load: () => Promise<{ default: GuideText }>) => dynamic(async () => {
  const [{ default: Page }, { default: text }] = await Promise.all([import('./Translated'), load()])
  return function TranslatedGuide() {
    return <Page lang={lang} text={text} />
  }
})

/** Help in each language, loaded only when it is read. */
const PAGES: Record<Lang, React.ComponentType> = {
  en: dynamic(() => import('./English')),
  es: page('es', () => import('./es')),
  fr: dynamic(() => import('./French')),
  ja: page('ja', () => import('./ja')),
  'zh-Hans': page('zh-Hans', () => import('./zh-Hans')),
  'zh-Hant': page('zh-Hant', () => import('./zh-Hant')),
}

export default function Guide({ lang }: { lang: Lang }) {
  const Page = PAGES[lang]
  return <Page />
}
