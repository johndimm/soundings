'use client'

import { useLanguage } from '@/app/components/Language'
import Guide from './Guide'

/** Help, in the language of the app. */
export default function GuidePage() {
  return <Guide lang={useLanguage().lang} />
}
