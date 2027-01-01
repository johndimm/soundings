'use client'

import { useRouter } from 'next/navigation'
import AppHeader from '@/app/components/AppHeader'
import { LanguagePicker } from '@/app/components/Language'
import type { Lang } from '@/app/lib/lang'

/** What Help shares between its languages. A change to the text of one belongs in the others too. */
export const linkClass = 'text-indigo-300 underline underline-offset-2 hover:text-indigo-100'

export function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export function Terms({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-zinc-800 border-y border-zinc-800">
      {items.map(([term, text]) => (
        <div key={term} className="py-2 sm:flex sm:gap-4">
          <dt className="shrink-0 font-medium sm:w-44">{term}</dt>
          <dd className="text-zinc-300">{text}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A picture from public/guide. Click it to see it full size. */
export function Shot({ name, width, height, alt, hint = 'See it full size', children }: { hint?: string; name: string; width: number; height: number; alt: string; children: React.ReactNode }) {
  const src = `/guide/${name}.webp`
  return (
    <figure className="space-y-1.5 py-1">
      <a href={src} target="_blank" rel="noopener" title={hint}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={width} height={height} loading="lazy" className="h-auto w-full rounded-lg border border-zinc-700" />
      </a>
      <figcaption className="text-sm text-zinc-400">{children}</figcaption>
    </figure>
  )
}

/** The page around the text, with a choice of the language for it and for the app. */
export function GuideFrame({ lang, title, children }: { lang: Lang; title: string; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <div className="flex min-h-screen scheme-dark flex-col bg-zinc-950 text-zinc-100">
      <AppHeader />
      <main lang={lang} className="mx-auto w-full max-w-[800px] space-y-10 px-4 pb-16 pt-4 text-[0.9375rem] leading-relaxed">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/soundings.png" alt="" className="mb-4 h-auto w-full" />
        <div className="flex items-baseline justify-between gap-4 [&+*]:-mt-6">
          <h1 className="text-2xl font-semibold">{title}</h1>
          {/* /guide/fr stays French whatever is chosen; /guide follows the choice. */}
          <LanguagePicker value={lang} onChoose={() => router.push('/guide')} className="min-h-[36px] px-2 text-sm" />
        </div>
        {children}
      </main>
    </div>
  )
}
