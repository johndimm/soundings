'use client'

import { useState } from 'react'
import { useT } from '@/app/components/Language'
import { FAVORITES_ID, deleteMyChannel, isEmpty, isNameFree, sameSelection, saveMyChannel, type MyChannel, type Selection } from '@/app/lib/myChannels'
import { describeLimits, useLimits, type Limits } from '@/app/lib/limits'
import { FAVORITES_SET, type FlatSong } from '@/app/lib/browseCatalog'

const LONGEST = 40
const link = 'min-h-[36px] shrink-0 px-2 text-zinc-200 underline hover:text-white'
const filled = 'shrink-0 rounded bg-indigo-600 px-3 py-1.5 font-medium text-white disabled:bg-zinc-700 disabled:text-zinc-400'

/** What the selection is about: the search, or the narrowest thing that is ticked. */
function nameFor({ ticks, search }: Selection, views: string): string {
  const ticked = ticks.artistName?.length ? ticks.artistName : ticks.set?.length ? ticks.set : ticks.channel?.length ? ticks.channel : ticks.channelGroup ?? []
  const name = search.trim() || ticked.slice(0, 2).join(', ') || views
  return name.charAt(0).toUpperCase() + name.slice(1, LONGEST)
}

/** The channels someone made here, and what can be done with the one that is open. */
export default function MyChannels({ channels, selection, openId, catalog, onOpen, onPlay, own: views, onOwn, onSaved, onDeleted }: {
  channels: MyChannel[]
  selection: Selection
  /** The channel whose selection was brought back last, or that was just saved. */
  openId: string | null
  catalog: FlatSong[]
  onOpen: (channel: MyChannel) => void
  onPlay: (id: string) => void
  /** The Views that the open channel has, or is getting, for itself. */
  own: Limits | null
  onOwn: (views: Limits | null) => void
  onSaved: (id: string, views: Limits | null) => void
  onDeleted: () => void
}) {
  const t = useT()
  const [deleting, setDeleting] = useState(false)
  /** The form for a name is there: for a new channel, or for the open one. */
  const [saving, setSaving] = useState<'new' | 'name' | null>(null)
  const now = useLimits()
  const nowText = describeLimits(now, t)
  /** What a new channel would keep. */
  const keeps = views ?? now
  const keepsText = describeLimits(keeps, t)
  const edited: Selection = { ...selection, limits: views ?? undefined }
  const open = channels.find(c => c.id === openId)
  const same = open && sameSelection(open.selection, edited)
  const own = open && open.id !== FAVORITES_ID ? open : undefined
  const label = (c: MyChannel) => (c.id === FAVORITES_ID ? t(FAVORITES_SET) : c.name)

  if (saving) {
    const suggested = nameFor(selection, keepsText)
    const first = [suggested, `${suggested}, ${keepsText || 2}`.slice(0, LONGEST)].find(n => isNameFree(n, catalog)) ?? suggested
    return (
      <NameForm
        key={saving}
        first={saving === 'name' && own ? own.name : first}
        views={saving === 'new' ? keepsText : ''}
        needsViews={isEmpty(selection)}
        isFree={name => isNameFree(name, catalog, saving === 'name' ? own?.id : undefined)}
        onCancel={() => setSaving(null)}
        onSave={(name, withViews) => {
          if (saving === 'name' && own) saveMyChannel({ ...own, name })
          else {
            const kept = withViews && keepsText ? { ...keeps, cleared: undefined } : null
            onSaved(saveMyChannel({ name, selection: { ...selection, limits: kept ?? undefined } }), kept)
          }
          setSaving(null)
        }}
      />
    )
  }
  const whole: Selection = { ...selection, limits: open ? edited.limits : now }
  const isNew = !isEmpty(whole) && !channels.some(c => sameSelection(c.selection, whole))
  return (
    // As wide as the filters below it, without making them wider.
    <div className="w-0 min-w-full pb-2 text-sm">
      <div role="group" aria-label={t('My channels')} className="flex flex-wrap gap-1.5">
        {channels.map(c => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c === open}
            onClick={() => { setDeleting(false); onOpen(c) }}
            className={`min-h-[32px] max-w-full truncate rounded-2xl border px-3 py-1 text-xs font-medium ${
              c.id === FAVORITES_ID ? 'border-rose-400/60 text-rose-300 hover:bg-rose-950' : 'border-zinc-500 text-zinc-200 hover:bg-zinc-800'
            } ${c === open ? (c.id === FAVORITES_ID ? 'bg-rose-950' : 'bg-zinc-700') : ''}`}
          >
            {label(c)}
          </button>
        ))}
        <button
          type="button"
          disabled={!isNew}
          onClick={() => setSaving('new')}
          title={t('Makes a channel for Player out of what is ticked, searched for and chosen under Views')}
          className="min-h-[32px] shrink-0 rounded-2xl border border-indigo-700 px-3 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-950 disabled:border-zinc-700 disabled:bg-transparent disabled:text-zinc-500"
        >
          {t(own ? 'Save as new channel' : 'Save as channel')}
        </button>
      </div>
      {open && !deleting && (
        <div className="flex flex-wrap items-center pt-1">
          {own && !same && !isEmpty(edited) && (
            <button type="button" onClick={() => saveMyChannel({ ...own, selection: edited })} className={`${filled} my-1 mr-2 max-w-full truncate`}>
              {t('Save changes to {name}', { name: own.name })}
            </button>
          )}
          <button type="button" onClick={() => onPlay(open.id)} title={t('Plays its songs at random on Player')} className={`${own && !same ? 'rounded border border-zinc-500 px-3 py-1.5 font-medium text-zinc-200 hover:bg-zinc-800' : filled} my-1 mr-1 max-w-full truncate`}>
            {t('Play {name}', { name: label(open) })}
          </button>
          {own && <button type="button" onClick={() => setSaving('name')} className={link}>{t('Rename')}</button>}
          {own && <button type="button" onClick={() => setDeleting(true)} className={link}>{t('Delete')}</button>}
          <button type="button" onClick={() => onOpen(open)} className={link}>{t('Close')}</button>
          {own && same && <p className="w-full pt-1 text-xs text-zinc-400">{t('To change it, tick or search for something else, then save.')}</p>}
          {own && (views || nowText) && (
            <p className="w-full pt-1 text-xs text-zinc-400">
              {views ? <>{t('Its own Views:')} <span className="text-amber-300">{describeLimits(views, t)}</span></> : t('It follows the Views chosen now.')}{' '}
              {(!views || describeLimits(views, t) !== nowText) && (
                <button type="button" onClick={() => onOwn(nowText ? { ...now, cleared: undefined } : null)} className="min-h-[32px] text-zinc-200 underline hover:text-white">
                  {!views ? t('Keep them in the channel') : nowText ? t('Use instead: {limits}', { limits: nowText }) : t('Follow the ones chosen now')}
                </button>
              )}
            </p>
          )}
        </div>
      )}
      {own && deleting && (
        <div className="flex flex-wrap items-center pt-1">
          <span className="mr-1 text-zinc-300">{t('Delete {name}? Its songs stay in the collection.', { name: own.name })}</span>
          <button type="button" onClick={() => { deleteMyChannel(own.id); setDeleting(false); onDeleted() }} className={link}>{t('Delete')}</button>
          <button type="button" onClick={() => setDeleting(false)} className={link}>{t('Cancel')}</button>
        </div>
      )}
    </div>
  )
}

function NameForm({ first, views, needsViews, isFree, onSave, onCancel }: { first: string; /** What is chosen under Views, which the channel gets too. */ views: string; /** Nothing else is chosen, so it can't do without. */ needsViews: boolean; isFree: (name: string) => boolean; onSave: (name: string, withViews: boolean) => void; onCancel: () => void }) {
  const t = useT()
  const [name, setName] = useState(first)
  const [withViews, setWithViews] = useState(true)
  const clean = name.replace(/\s+/g, ' ').trim()
  const free = isFree(clean)
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        if (clean && free) onSave(clean, withViews)
      }}
      className="flex w-0 min-w-full flex-wrap items-center gap-2 pb-3 text-sm"
    >
      <label htmlFor="channel-name" className="w-full text-zinc-300">{t('Name of the channel')}</label>
      <input
        id="channel-name"
        value={name}
        onChange={e => setName(e.target.value)}
        onFocus={e => e.target.select()}
        maxLength={LONGEST}
        autoFocus
        autoComplete="off"
        className="w-full rounded border border-zinc-600 px-2 py-1.5 text-base"
      />
      {views && (
        <label className="flex w-full min-h-[32px] cursor-pointer items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={withViews || needsViews} disabled={needsViews} onChange={e => setWithViews(e.target.checked)} className="size-[18px] shrink-0 accent-indigo-600" />
          <span>{t('Always with these Views:')} <span className="text-amber-300">{views}</span></span>
        </label>
      )}
      <button type="submit" disabled={!clean || !free} className={filled}>{t('Save')}</button>
      <button type="button" onClick={onCancel} className={link}>{t('Cancel')}</button>
      {clean && !free && <p role="alert" className="w-full text-amber-300">{t('There is already a channel or group with that name.')}</p>}
    </form>
  )
}
