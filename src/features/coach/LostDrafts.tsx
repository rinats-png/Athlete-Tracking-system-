import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/Panel'
import { getTest } from '@/data/testCatalog'
import { useLocale } from '@/features/shared/useLocale'
import { pick } from '@/i18n/pick'
import { formatDate } from '@/lib/format'
import { draftsOfDay, readDraft } from './groupDraft'
import { useOpenText } from './OpenElsewhere'

/** Den Testtag gibt es nicht mehr: was unter ihm offen liegt, nennen und zum Gruppentest führen. */
export function LostDrafts({ testDayId }: { testDayId: string }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const openText = useOpenText()
  const found = draftsOfDay(testDayId).flatMap((d) => {
    const rows = openText(d.slug, readDraft(d.key))
    return rows.length ? [{ ...d, rows }] : []
  })
  if (found.length === 0) return null
  return (
    <Panel className="mt-3 p-[18px]" data-testid="testday-drafts">
      <p role="alert" className="text-[13px] leading-snug text-ink-secondary">{t('group.lostHint')}</p>
      {found.map((d) => {
        const title = `${pick(getTest(d.slug)?.name, locale) ?? d.slug}, ${formatDate(`${d.day}T12:00:00Z`, locale)}`
        return (
          <section key={d.key} className="mt-3">
            <h2 className="section-title">{title}</h2>
            <ul className="mt-1 divide-y divide-line text-[15px]">
              {d.rows.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-x-3 py-1.5">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{row.name}</span>
                  <span className="readout font-semibold">{row.text}</span>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="sm" className="mt-2 min-h-11 max-w-full whitespace-normal">
              <Link to={`/trainer/gruppentest?test=${d.slug}&tag=${d.day}&testtag=${testDayId}`}>{t('group.title')}</Link>
            </Button>
          </section>
        )
      })}
    </Panel>
  )
}
