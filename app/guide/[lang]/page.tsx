import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LANGS, isLang, makeT } from '@/app/lib/lang'
import { loadWords } from '@/app/lib/words'
import Guide from '../Guide'
import ChooseLanguage from './ChooseLanguage'

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  if (!isLang(lang)) return {}
  return { title: `Soundings: ${makeT(lang, await loadWords(lang))('Help')} (${LANGS[lang]})` }
}

/** Addresses such as /guide/fr, to send to people who read that language. */
export default async function GuideInPage({ params }: Props) {
  const { lang } = await params
  if (!isLang(lang)) notFound()
  return <><ChooseLanguage lang={lang} /><Guide lang={lang} /></>
}
