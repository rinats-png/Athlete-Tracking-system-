import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import type { HealthKeys } from '@/lib/health/crypto'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { splitMissing, type MissingChoice, type MissingEntry } from '@/lib/supabase/healthMissing'
import { wantBack } from '@/lib/supabase/healthRun'
import { entryText, type AnyHealthEntry } from './entryText'
import { useMissing, useMissingContent } from './useMissing'

/**
 * «Auf diesem Gerät fehlen n Einträge, die im Konto noch liegen»
 * (`lib/supabase/healthMissing.ts`). Damit klar ist, wonach gefragt wird, holt die
 * Frage den Inhalt vom Server, solange sie zu sehen ist; auf dem Gerät bleibt er
 * nicht. Ohne Netz stehen nur Art und Tag da.
 *
 * Angekreuzt ist, was sicher schon hier war. Was seither ein anderes Gerät
 * hochgeladen hat, kann neu sein: es steht offen da und wird nur gelöscht, wenn es
 * jemand selbst ankreuzt. Ebenso, was in der Liste gleich aussieht: das steht als
 * eine Zeile da und geht nur zusammen.
 *
 * `answered`: die Antwort steht auf dem Gerät und gilt; der Abgleich danach führt
 * sie aus, jetzt oder beim nächsten Mal.
 */
export function MissingQuestion({ keys, busy, answered }: { keys: HealthKeys; busy: boolean; answered: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { activeAthleteId, dropMissingEntries } = useAppData()
  const { ask } = useMissing()
  const content = useMissingContent(ask, keys)
  const [chosen, setChosen] = useState<ReadonlyMap<string, MissingChoice>>(new Map())

  const nameOf = (category: MissingEntry['category']) => (category ? t(`health.categories.${category}`) : t('peak.title'))
  const headOf = (m: MissingEntry) => [nameOf(m.category), ...(m.day ? [formatDate(m.day, locale)] : []), t('health.missing.uploaded', { date: formatDate(m.at, locale) })].join(' · ')
  const textOf = (m: MissingEntry): string => {
    const data = content?.get(m.row) as { time?: string | null; name?: string } | undefined
    if (!data) return ''
    try {
      return [data.time, ...(m.category ? entryText(m.category, data as AnyHealthEntry, t, locale) : [data.name])].filter(Boolean).join(' · ')
    } catch {
      // Von einer anderen Fassung geschrieben: dann bleibt es bei Art und Tag.
      return ''
    }
  }
  const lines = new Map<string, MissingEntry[]>()
  for (const m of [...ask].sort((a, b) => Number(a.sure) - Number(b.sure) || b.day.localeCompare(a.day))) {
    const text = `${headOf(m)}\n${textOf(m)}`
    lines.set(text, [...(lines.get(text) ?? []), m])
  }
  const alike = content ? [...lines.values()].filter((line) => line.length > 1).flat() : []
  // Was einmal ohne Kreuz dastand, bekommt keines, nur weil der andere sich ändert.
  const unnoted = alike.filter((m) => !chosen.has(m.row))
  if (unnoted.length > 0) setChosen(new Map([...chosen, ...unnoted.map((m) => [m.row, { at: m.at, drop: false }] as const)]))
  if (ask.length === 0) return null

  const kinds = [...new Set(ask.map((m) => m.category))].map((category) => `${nameOf(category)}: ${ask.filter((m) => m.category === category).length}`)
  const unsure = ask.filter((m) => !m.sure).length
  const { drop, keep } = splitMissing([...lines.values()], chosen)
  const restore = (entries: MissingEntry[]) => entries.length > 0 && wantBack(activeAthleteId, entries.map((m) => m.row))
  const choose = (line: MissingEntry[], checked: boolean) => setChosen((before) => new Map([...before, ...line.map((m) => [m.row, { at: m.at, drop: checked }] as const)]))

  return (
    <div className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" role="alert" data-testid="health-missing">
      <p className="max-w-[62ch] text-[13px] text-ink">{t('health.missing.title', { count: ask.length })}</p>
      <p className="mt-1">{kinds.join(' · ')}</p>
      <p className="mt-1 max-w-[62ch]">{t('health.missing.why')}</p>
      {unsure > 0 && <p className="mt-1 max-w-[62ch] text-ink">{t('health.missing.unsure', { count: unsure })}</p>}
      <details className="mt-2" open={unsure > 0 || alike.length > 0}>
        <summary className="min-h-11 cursor-pointer content-center">{t('health.missing.each')}</summary>
        <p className="max-w-[62ch]">{content ? t('health.missing.hint') : t('health.key.checking')}</p>
        {content && (
          <ul className="mt-1 max-h-72 overflow-y-auto">
            {[...lines].map(([text, line]) => (
              <li key={line[0].row}>
                <label className="flex min-h-11 items-center gap-2 py-1">
                  <input type="checkbox" className="size-5 shrink-0" checked={drop.includes(line[0])} disabled={busy} onChange={(e) => choose(line, e.target.checked)} />
                  <span>
                    {text.split('\n').filter(Boolean).map((part) => (
                      <span key={part} className="block">
                        {part}
                      </span>
                    ))}
                    {line.length > 1 && <span className="block text-ink">{t('health.missing.alike', { count: line.length })}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </details>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="sm" disabled={busy} data-testid="health-missing-restore" onClick={() => { restore(ask); answered() }}>
          {t('health.missing.restore')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy || !content || drop.length === 0} data-testid="health-missing-drop" onClick={() => { restore(keep); dropMissingEntries(drop); answered() }}>
          {t('health.missing.drop')}
        </Button>
      </div>
    </div>
  )
}
