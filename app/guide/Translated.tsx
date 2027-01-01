'use client'

import Link from 'next/link'
import { Fragment } from 'react'
import type { Lang } from '@/app/lib/lang'
import { GuideFrame, Section, Shot, Terms, linkClass } from './parts'
import sizes from './shots.json'

/** Help as plain text. In a text, [words](/address) is a link and **words** are bold. */
export type GuideText = {
  title: string
  intro: string[]
  /** The link to the report of failed tracks. */
  failed: string
  sections: {
    id: string
    title: string
    text?: string[]
    shots?: { name: string; alt: string; caption: string }[]
    terms?: [string, string][]
    list?: string[]
    after?: string[]
  }[]
}

function Rich({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/).map((part, i) => {
    const link = part.match(/^\[(.+)\]\((.+)\)$/)
    if (link?.[2].startsWith('/')) return <Link key={i} href={link[2]} className={linkClass}>{link[1]}</Link>
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer" className={linkClass}>{link[1]}</a>
    return part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>
  })
}

/** Help in a language whose words are in a file of their own. English.tsx and French.tsx say the same. */
export default function Translated({ lang, text: { title, intro, failed, sections } }: { lang: Lang; text: GuideText }) {
  const size = (sizes as unknown as Record<string, Record<string, [number, number]>>)[lang]
  return (
    <GuideFrame lang={lang} title={title}>
      <header className="space-y-4">
        {intro.map((p, i) => <p key={i}><Rich text={p} /></p>)}
        <nav aria-label={title} className="flex flex-wrap gap-x-4 gap-y-1">
          {sections.map(s => <a key={s.id} href={`#${s.id}`} className={linkClass}>{s.title}</a>)}
          <Link href="/playback-log" className={linkClass}>{failed}</Link>
        </nav>
      </header>
      {sections.map(s => (
        <Section key={s.id} id={s.id} title={s.title}>
          {s.text?.map((p, i) => <p key={i}><Rich text={p} /></p>)}
          {s.shots?.map(shot => (
            <Shot key={shot.name} name={`${lang}-${shot.name}`} width={size[shot.name][0]} height={size[shot.name][1]} alt={shot.alt} hint={shot.caption}>{shot.caption}</Shot>
          ))}
          {s.terms && <Terms items={s.terms} />}
          {s.list && <ul className="list-disc space-y-1 pl-5">{s.list.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          {s.after?.map((p, i) => <p key={i}><Rich text={p} /></p>)}
        </Section>
      ))}
    </GuideFrame>
  )
}
