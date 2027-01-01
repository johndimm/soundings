'use client'

import { useLanguage } from '@/app/components/Language'
import English from './English'
import French from './French'

/** Help, in the language of the app. */
export default function GuidePage() {
  return useLanguage().lang === 'fr' ? <French /> : <English />
}
