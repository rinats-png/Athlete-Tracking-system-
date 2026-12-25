import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import type { HealthKeys } from '@/lib/health/crypto'
import { healthRecords } from '@/lib/health/sync'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { noteMissingDropped, splitMissing, type MissingChoice, type MissingEntry } from '@/lib/supabase/healthMissing'
import { wantBack } from '@/lib/supabase/healthRun'
import { readHealthRows } from '@/lib/supabase/healthSync'
import { entryText, type AnyHealthEntry } from './entryText'
import { useMissing } from './useMissing'

/** So lange wartet «Inhalt zeigen» auf den Server. */
const READ_MS = 8000

/**
 * «Auf diesem Gerät fehlen n Einträge, die im Konto noch liegen»
 * (`lib/supabase/healthMissing.ts`). Gefragt wird nach Zahl, Art und Tag. Den
 * Inhalt zeigt eine Zeile auf Tippen: er kommt dann vom Server, steht nur auf dem
 * Bildschirm und bleibt nicht auf dem Gerät.
 *
 * Angekreuzt ist, was sicher schon hier war. Was seither ein anderes Gerät
 * hochgeladen hat, kann neu sein: es steht offen da und wird nur gelöscht, wenn es
 * jemand selbst ankreuzt. Ebenso, was in der Liste gleich aussieht: das ist nur
 * zusammen wählbar, bis der Inhalt es unterscheidet.
 *
 * Umgekehrt (`lost`): «n Einträge liegen auf diesem Gerät, im Konto aber nicht
 * mehr». Ihr Inhalt ist hier und steht gleich da; angekreuzt ist nichts.
 *
 * `answered`: die Antwort steht auf dem Gerät und gilt; der Abgleich danach führt
 * sie aus, jetzt oder beim nächsten Mal.
 */
export function MissingQuestion(props: { keys: HealthKeys; busy: boolean; answered: () => void }) {
  const { ask } = useMissing()
  return [false, true].map((lost) => <Question key={String(lost)} {...props} lost={lost} ask={ask.filter((m) => m.lost === lost)} />)
}

function Question({ keys, busy, answered, lost, ask }: { keys: HealthKeys; busy: boolean; answered: () => void; lost: boolean; ask: MissingEntry[] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { store, activeAthleteId, dropMissingEntries } = useAppData()
  const athlete = store.athletes.find((a) => a.id === activeAthleteId)
  const here = new Map(lost && athlete && ask.length > 0 ? healthRecords(athlete).map((record) => [record.entryId, record.data]) : [])
  const say = lost ? 'health.lost' : 'health.missing'
  const [chosen, setChosen] = useState<ReadonlyMap<string, MissingChoice>>(new Map())
  /** Angesehener Inhalt je Zeile und zu welcher Fassung. `null`: er war nicht zu lesen. */
  const [read, setRead] = useState<ReadonlyMap<string, { at: string; data: unknown }>>(new Map())
  const [reading, setReading] = useState(false)
  /** Gleich Aussehendes zusammen: einer davon allein verriete nicht, was der andere ist. */
  const show = async (line: MissingEntry[]) => {
    setReading(true)
    const late = new Promise<null>((resolve) => setTimeout(resolve, READ_MS, null))
    const rows = await Promise.race([readHealthRows(keys, activeAthleteId, line.map((m) => m.row)).catch(() => null), late])
    const dataOf = ({ row, at }: MissingEntry) => (rows?.get(row)?.at === at ? rows.get(row)!.data : null)
    setRead((before) => new Map([...before, ...line.map((m) => [m.row, { at: m.at, data: dataOf(m) }] as const)]))
    setReading(false)
  }
  const contentOf = (m: MissingEntry) => (lost ? here.get(m.entryId) : read.get(m.row)?.at === m.at ? read.get(m.row)!.data : undefined)

  const nameOf = (category: MissingEntry['category']) => (category ? t(`health.categories.${category}`) : t('peak.title'))
  const headOf = (m: MissingEntry) => [nameOf(m.category), ...(m.day ? [formatDate(m.day, locale)] : []), t('health.missing.uploaded', { date: formatDate(m.at, locale) })].join(' · ')
  const textOf = (m: MissingEntry): string => {
    const data = contentOf(m) as { time?: string | null; name?: string } | undefined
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
  const alike = [...lines.values()].filter((line) => line.length > 1).flat()
  // Was einmal ohne Kreuz dastand, bekommt keines, nur weil der andere sich ändert oder der Inhalt dazukommt.
  const unnoted = alike.filter((m) => !chosen.has(m.row))
  if (unnoted.length > 0) setChosen(new Map([...chosen, ...unnoted.map((m) => [m.row, { at: m.at, drop: false }] as const)]))
  if (ask.length === 0) return null

  const kinds = [...new Set(ask.map((m) => m.category))].map((category) => `${nameOf(category)}: ${ask.filter((m) => m.category === category).length}`)
  const unsure = lost ? 0 : ask.filter((m) => !m.sure).length
  const { drop, keep } = splitMissing([...lines.values()], chosen)
  const restore = (entries: MissingEntry[]) => entries.length > 0 && wantBack(activeAthleteId, entries.map((m) => m.row))
  const choose = (line: MissingEntry[], checked: boolean) => setChosen((before) => new Map([...before, ...line.map((m) => [m.row, { at: m.at, drop: checked }] as const)]))

  return (
    <div className="border-l-2 border-warning bg-warning/10 px-3 py-2 text-[12px] leading-relaxed" role="alert" data-testid={lost ? 'health-lost' : 'health-missing'}>
      <p className="max-w-[62ch] text-[13px] text-ink">{t(`${say}.title`, { count: ask.length })}</p>
      <p className="mt-1">{kinds.join(' · ')}</p>
      <p className="mt-1 max-w-[62ch]">{t(`${say}.why`)}</p>
      {unsure > 0 && <p className="mt-1 max-w-[62ch] text-ink">{t('health.missing.unsure', { count: unsure })}</p>}
      {alike.length > 0 && <p className="mt-1 max-w-[62ch] text-ink">{t(`${say}.alike`, { count: alike.length })}</p>}
      <details className="mt-2" open={unsure > 0 || lost}>
        <summary className="min-h-11 cursor-pointer content-center">{t('health.missing.each')}</summary>
        <p className="max-w-[62ch]">{t(`${say}.hint`)}</p>
        <ul className="mt-1 max-h-72 overflow-y-auto">
          {[...lines.values()].flatMap((line) =>
            line.map((m) => (
              <li key={m.row} className="flex flex-wrap items-center gap-x-2">
                <label className="flex min-h-11 flex-1 basis-56 items-center gap-2 py-1">
                  <input type="checkbox" className="size-5 shrink-0" checked={drop.includes(m)} disabled={busy} onChange={(e) => choose(line, e.target.checked)} />
                  <span>
                    {headOf(m)}
                    {textOf(m) && <span className="block text-ink">{textOf(m)}</span>}
                  </span>
                </label>
                {contentOf(m) == null && (
                  <Button type="button" variant="ghost" size="sm" disabled={reading} aria-label={`${t('health.missing.show')}: ${headOf(m)}`} onClick={() => void show(line)}>
                    {t('health.missing.show')}
                  </Button>
                )}
                {contentOf(m) === null && (
                  <p role="status" className="basis-full text-ink">
                    {t('health.missing.unread')}
                  </p>
                )}
              </li>
            )),
          )}
        </ul>
      </details>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="sm" disabled={busy} data-testid={lost ? 'health-lost-keep' : 'health-missing-restore'} onClick={() => { restore(ask); answered() }}>
          {t(lost ? 'health.lost.keep' : 'health.missing.restore')}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy || drop.length === 0} data-testid={lost ? 'health-lost-drop' : 'health-missing-drop'} onClick={() => { restore(keep); dropMissingEntries(drop, noteMissingDropped); answered() }}>
          {t('health.missing.drop')}
        </Button>
      </div>
    </div>
  )
}
