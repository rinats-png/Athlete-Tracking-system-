import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ExternalLink } from 'lucide-react'
import { METHOD_CLASSES, type Measure, type Method } from '@/domain/methodClass'
import { cn } from '@/lib/utils'

const toggle = 'inline-flex min-h-11 items-center gap-1.5 text-left'
const link = 'inline-flex min-h-11 items-center gap-1 text-accent-text underline underline-offset-2'

/**
 * Kennzeichnung einer Methode, in jedem Bau: der Name der Klasse; beim
 * Antippen Kriterium, Herkunft der Zahlen, alle Quellen, Prüfstatus und die
 * Übersicht der fünf Klassen (docs/training/METHODENKLASSEN.md).
 * `planned`: die Zahlen kommen aus der Einheit, nicht aus der Vorlage.
 * Ohne Klasse (Messverfahren): kein Kriterium und keine Klassenübersicht.
 * `note`: Kurztext zur Methode, steht über der Herkunft. `template={false}`: es gibt keine Vorlage.
 */
export function MethodClassInfo({ method, name, testId, planned = false, note, template = true, className }: { method: Method | Measure; /** Name der Methode: der Knopf nennt ihn Screenreadern mit. */ name: string; testId: string; planned?: boolean; note?: string; template?: boolean; className?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [all, setAll] = useState(false)
  const id = useId()
  const label = method.klass ? t(`method.class.${method.klass}`) : t('method.measure')
  return (
    <div className={cn('text-[13px] text-ink-secondary', className)} data-testid={testId}>
      <button type="button" aria-label={`${name}: ${label}`} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} data-testid={`${testId}-toggle`} className={cn(toggle, 'max-w-full rounded-pill border border-line bg-surface px-3 font-semibold text-ink')}>
        <span className="min-w-0">{label}</span>
        <ChevronDown size={16} aria-hidden className={cn('shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={id} className="mt-1 space-y-2 rounded-2xl bg-surface p-3 text-left [overflow-wrap:anywhere]" data-testid={`${testId}-details`}>
          {method.klass && <p className="text-ink">{t(`method.criterion.${method.klass}`)}</p>}
          {note && <p>{note}</p>}
          <p>{t('method.originLabel', { origin: t(`method.origin.${planned ? 'planned' : method.origin}`) })}</p>
          {method.sources.length === 0 ? <p>{t('method.noSource')}</p> : (
            <ul>
              {method.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className={link} data-testid={`${testId}-source`}>
                    {t(s.background ? 'method.background' : 'method.source', { name: s.label })}<ExternalLink size={12} aria-hidden className="shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {method.status === 'unreviewed' && <p data-testid={`${testId}-status`}>{t('method.unreviewed')}</p>}
          {template && <p>{t('method.forTemplate')}</p>}
          {method.klass && (
            <>
              <button type="button" aria-expanded={all} onClick={() => setAll(!all)} data-testid={`${testId}-all`} className={cn(toggle, 'text-accent-text')}>
                {t('method.allClasses')}<ChevronDown size={16} aria-hidden className={cn('shrink-0 transition-transform', all && 'rotate-180')} />
              </button>
              {all && (
                <dl className="space-y-2" data-testid={`${testId}-overview`}>
                  {METHOD_CLASSES.map((k) => (
                    <div key={k}>
                      <dt className="font-semibold text-ink">{t(`method.class.${k}`)}</dt>
                      <dd>{t(`method.criterion.${k}`)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
