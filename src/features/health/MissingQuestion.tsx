import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { splitMissing, type MissingChoice, type MissingEntry } from '@/lib/supabase/healthMissing'
import { wantBack } from '@/lib/supabase/healthRun'
import { useMissing } from './useMissing'

/**
 * «Auf diesem Gerät fehlen n Einträge, die im Konto noch liegen»
 * (`lib/supabase/healthMissing.ts`). Gefragt wird nach Zahl, Art und Tag, nicht
 * nach dem Inhalt: den hat dieses Gerät nicht geholt.
 *
 * Angekreuzt ist, was sicher schon hier war. Was seither ein anderes Gerät
 * hochgeladen hat, kann neu sein: es steht offen da und wird nur gelöscht, wenn es
 * jemand selbst ankreuzt.
 *
 * `answered`: die Antwort steht auf dem Gerät und gilt; der Abgleich danach führt
 * sie aus, jetzt oder beim nächsten Mal.
 */
export function MissingQuestion({ busy, answered }: { busy: boolean; answered: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activeAthleteId, dropMissingEntries } = useAppData()
  const { ask } = useMissing()
  const [chosen, setChosen] = useState<ReadonlyMap<string, MissingChoice>>(new Map())
  if (ask.length === 0) return null
  const nameOf = (category: MissingEntry['category']) => (category ? t(`health.categories.${category}`) : t('peak.title'))
  const kinds = [...new Set(ask.map((m) => m.category))].map((category) => `${nameOf(category)}: ${ask.filter((m) => m.category === category).length}`)
  const unsure = ask.filter((m) => !m.sure).length
  const { drop, keep } = splitMissing(ask, chosen)
  const restore = (entries: MissingEntry[]) => entries.length > 0 && wantBack(activeAthleteId, entries.map((m) => m.row))
  const choose = ({ row, at }: MissingEntry, checked: boolean) => setChosen((before) => new Map(before).set(row, { at, drop: checked }))
  const dayOf = ({ category, day }: MissingEntry) => {
    const [date, time] = day.split(' ')
    // Die Uhrzeit nur, wo sonst zwei gleich aussähen.
    const twins = ask.filter((m) => m.category === category && m.day.startsWith(date)).length > 1
    return [formatDate(date, locale), ...(twins && time ? [time] : [])].join(', ')
  }

  return (
    <div className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" role="alert" data-testid="health-missing">
      <p className="max-w-[62ch] text-[13px] text-ink">{t('health.missing.title', { count: ask.length })}</p>
      <p className="mt-1">{kinds.join(' · ')}</p>
      <p className="mt-1 max-w-[62ch]">{t('health.missing.why')}</p>
      {unsure > 0 && <p className="mt-1 max-w-[62ch] text-ink">{t('health.missing.unsure', { count: unsure })}</p>}
      <details className="mt-2" open={unsure > 0}>
        <summary className="min-h-11 cursor-pointer content-center">{t('health.missing.each')}</summary>
        <p className="max-w-[62ch]">{t('health.missing.hint')}</p>
        <ul className="mt-1 max-h-72 overflow-y-auto">
          {[...ask].sort((a, b) => Number(a.sure) - Number(b.sure) || b.day.localeCompare(a.day)).map((m) => (
            <li key={m.row}>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-5 shrink-0" checked={drop.includes(m)} disabled={busy} onChange={(e) => choose(m, e.target.checked)} />
                <span>
                  {[nameOf(m.category), ...(m.day ? [dayOf(m)] : []), t('health.missing.uploaded', { date: formatDate(m.at, locale) })].join(' · ')}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="sm" disabled={busy} data-testid="health-missing-restore" onClick={() => { restore(ask); answered() }}>
          {t('health.missing.restore')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy || drop.length === 0} data-testid="health-missing-drop" onClick={() => { restore(keep); dropMissingEntries(drop); answered() }}>
          {t('health.missing.drop')}
        </Button>
      </div>
    </div>
  )
}
