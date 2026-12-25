import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { areaLabel, describeRecord, differences } from '@/features/shared/describeRecord'
import { formatDate } from '@/lib/format'
import { newId, type StoredAthlete, type ImportOutcome } from '@/lib/store/localStore'
import type { QuarantineEntry } from '@/lib/store/schema'
import { ownerPrint, readSyncState } from '@/lib/supabase/syncState'
import { readSyncBase } from '@/lib/supabase/syncBase'
import { byPerson, defaultSelection, entryCount, planRestore, restoreKey, separatePersons, type RestoreArea, type RestoreItem, type RestoreState } from '@/domain/restore'

const ORDER: RestoreState[] = ['new', 'changed', 'conflict', 'deleted', 'same']
const STEP = 50

/**
 * Vorschau vor dem Zurückspielen. Nichts geschieht ohne den Knopf unten;
 * Gelöschtes und Geändertes ist erst dabei, wenn es jemand ankreuzt.
 */
export function RestoreSheet({ file, onClose }: { file: ImportOutcome; onClose: (done: boolean, repaired?: QuarantineEntry[]) => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store, restoreBackup } = useAppData()
  const own = ownerPrint()
  const foreign = file.owner != null && own != null && file.owner !== own
  // Einmal beim Öffnen: neue Kennungen dürfen sich danach nicht mehr ändern.
  const [backup] = useState(() => byPerson(store, foreign ? separatePersons(store, file.data!, newId) : file.data!))
  const plan = useMemo(() => {
    const open = new Set((readSyncBase()?.conflicts ?? []).map((c) => restoreKey(c.athleteId, c.area, c.id)))
    return planRestore(store, backup, { createdAt: file.createdAt, open, deletedAthletes: new Set(Object.keys(readSyncState().deleted)) })
  }, [store, backup, file.createdAt])
  // Eine Wahl gilt für den Zustand, in dem sie getroffen wurde: wird ein
  // Eintrag inzwischen anderswo gelöscht, ist er nicht mehr angekreuzt.
  const [picked, setPicked] = useState<ReadonlyMap<string, { state: RestoreState; on: boolean }>>(new Map())
  const selected = useMemo(() => {
    const preset = defaultSelection(plan)
    return new Set(plan.items.filter((i) => (picked.get(i.key)?.state === i.state ? picked.get(i.key)!.on : preset.has(i.key))).map((i) => i.key))
  }, [plan, picked])
  const [shown, setShown] = useState<Partial<Record<RestoreState, number>>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [foreignOk, setForeignOk] = useState(false)
  const several = store.athletes.length > 1 || backup.athletes.length > 1
  const count = plan.items.filter((i) => i.state !== 'same' && selected.has(i.key)).length

  const toggle = (items: RestoreItem[], on: boolean) =>
    setPicked((now) => {
      const next = new Map(now)
      for (const i of items) next.set(i.key, { state: i.state, on })
      return next
    })

  const apply = async () => {
    setBusy(true)
    setError(null)
    const outcome = await restoreBackup(backup, plan, selected).catch(() => 'no_backup' as const)
    setBusy(false)
    if (outcome === 'done') {
      // Was ohne eine unmögliche Angabe zurückkam, unter der Kennung, die die Person hier trägt.
      const repaired = file.report.repaired.flatMap((e) => {
        const cut = e.id.lastIndexOf('/')
        const index = file.data!.athletes.findIndex((a) => a.id === e.id.slice(0, cut))
        const owner = backup.athletes[index]?.id
        const id = e.id.slice(cut + 1)
        const area = e.kind.slice(e.kind.lastIndexOf('.') + 1) as RestoreArea
        const item = plan.items.find((i) => i.area === area && i.id === id && (area === 'testDays' || i.athleteId === owner))
        if (item && !selected.has(item.key)) return []
        return [owner ? { ...e, id: `${owner}/${id}` } : e]
      })
      onClose(true, repaired)
    }
    else setError(`restore.error.${outcome}`)
  }

  const line = (i: RestoreItem) => {
    const { title } = describeRecord(i.area, i.backup, t, locale)
    const name = several && i.area !== 'person' && i.athleteId ? (store.athletes.find((a) => a.id === i.athleteId)?.name ?? '') : ''
    return (
      <>
        <span className="block font-medium break-words">{title}</span>
        <span className="block text-[12px] text-ink-muted">{[areaLabel(i.area, t), name].filter(Boolean).join(' · ')}{i.area === 'person' && ` · ${t('restore.wholeAthlete', { count: entryCount(i.backup as unknown as StoredAthlete) })}`}</span>
        {(i.state === 'changed' || i.state === 'conflict') && <Difference item={i} />}
      </>
    )
  }

  return (
    <Sheet open onClose={() => onClose(false)} title={t('restore.title')} testId="restore">
      <div className="space-y-4 text-[14px] leading-relaxed">
        <p className="text-ink-secondary">
          {file.createdAt ? t('restore.from', { date: formatDate(file.createdAt, locale) }) : t('restore.fromUnknown')} {t('restore.intro')}
        </p>

        {foreign && (
          <label className="flex items-start gap-3 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2" data-testid="restore-foreign">
            <input type="checkbox" className="mt-1 size-5 shrink-0" checked={foreignOk} onChange={(e) => setForeignOk(e.target.checked)} />
            <span>{t('restore.foreign')}</span>
          </label>
        )}

        {ORDER.map((state) => {
          const items = plan.items.filter((i) => i.state === state)
          if (items.length === 0) return null
          const keys = items.map((i) => i.key)
          const on = keys.filter((k) => selected.has(k)).length
          const limit = shown[state] ?? 0
          return (
            <section key={state} data-testid={`restore-${state}`} data-count={items.length} className="border-t border-line pt-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-medium">{t(`restore.group.${state}`, { n: items.length })}</h3>
                {state !== 'same' && (
                  <label className="-my-2 flex min-h-11 shrink-0 items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      className="size-5"
                      data-testid={`restore-all-${state}`}
                      checked={on === items.length}
                      ref={(el) => {
                        if (el) el.indeterminate = on > 0 && on < items.length
                      }}
                      onChange={(e) => toggle(items, e.target.checked)}
                    />
                    {t('restore.all')}
                  </label>
                )}
              </div>
              <p className="text-[13px] text-ink-secondary">{t(`restore.hint.${state}`)}</p>
              {state !== 'same' && (
                <>
                  <ul>
                    {items.slice(0, limit).map((i) => (
                      <li key={i.key} className="border-t border-line first:border-t-0">
                        <label className="flex min-h-11 items-start gap-3 py-2">
                          <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={selected.has(i.key)} onChange={(e) => toggle([i], e.target.checked)} />
                          <span className="min-w-0 flex-1">{line(i)}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {limit < items.length && (
                    <button type="button" className="min-h-11 text-[13px] underline underline-offset-2" data-testid={`restore-show-${state}`} onClick={() => setShown((s) => ({ ...s, [state]: limit + STEP }))}>
                      {limit === 0 ? t('restore.show') : t('restore.more', { count: items.length - limit })}
                    </button>
                  )}
                </>
              )}
            </section>
          )
        })}

        <p className="border-t border-line pt-3 text-[13px] text-ink-secondary">{t('restore.safety')}</p>
        {error && <p role="alert" className="text-critical">{t(error)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="primary" disabled={busy || count === 0 || (foreign && !foreignOk)} data-testid="restore-apply" onClick={() => void apply()}>
            {count === 0 ? t('restore.nothing') : t('restore.apply', { count })}
          </Button>
          <Button type="button" variant="ghost" onClick={() => onClose(false)}>
            {t('actions.cancel')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

function Difference({ item }: { item: RestoreItem }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { rows, more } = differences(item.area, item.mine, item.result, t, locale)
  if (more) return <span className="block text-[12px] text-ink-secondary">{t('sync.otherDiffer')}</span>
  return (
    <span className="block text-[12px] break-words text-ink-secondary">
      {rows.map((r) => (
        <span key={r.key} className="block">{t('restore.change', { label: r.label, now: r.mine, then: r.theirs })}</span>
      ))}
    </span>
  )
}
