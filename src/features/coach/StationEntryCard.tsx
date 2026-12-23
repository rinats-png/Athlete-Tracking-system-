import { PersonName } from './PersonName'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DecimalInput } from '@/components/ui/DecimalInput'
import { MethodField } from '@/features/shared/MethodField'
import { VariantFields } from '@/features/shared/VariantFields'
import { variantFieldsOf } from '@/domain/testVariants'
import { statedVariants } from '@/domain/testVariantEntry'
import type { ConsentStatus } from '@/domain/consent'
import { methodChoicesFor } from '@/data/protocolTexts'
import { hasErrors, valueIssues } from '@/domain/validation'
import type { TestDefinition } from '@/data/testCatalog'
import { readDraft, writeDraftEntry } from './groupDraft'
import { NumberHint } from './NumberHint'

/**
 * Dunkle Eingabekarte: eine Person, ein Wert, eine Taste. Schreibt über
 * denselben Weg wie der Gruppentest (`useStationSave`) und teilt sich mit ihm
 * den Entwurf (`groupDraft`). Die Karte wird je Person und Station neu
 * aufgebaut, damit nie ein Wert bei der falschen Person landet.
 */
export function StationEntryCard({
  draftKey,
  athleteId,
  name,
  stationLabel,
  note,
  test,
  locked,
  onGrant,
  method,
  onMethod,
  variant,
  onVariant,
  onSave,
  onClear,
  holdUntil,
  failed,
  existing,
  groupHref,
  onAbsent,
}: {
  /** Derselbe Schlüssel wie im Gruppentest: `test|tag`. */
  draftKey: string
  athleteId: string
  name: string
  stationLabel: string
  /** Die Person steht nicht mehr in diesem Testtag; die Karte bleibt für den offenen Wert. */
  note?: string
  test: TestDefinition
  /** Gesperrt (Einwilligung oder Stufe): statt der Taste der Grund und der Weg. */
  locked: ConsentStatus | null
  onGrant: () => void
  method: string | null
  onMethod: (method: string | null) => void
  variant: Record<string, number | null>
  onVariant: (changed: Record<string, number | null>) => void
  onSave: (value: number) => void
  /** Das Feld wurde geleert: ein nicht gesicherter Wert gilt als verworfen. */
  onClear: () => void
  /** Bis dahin zählt nur ein selbst getippter Wert (Doppeltipp nach dem Weiterspringen). */
  holdUntil: number
  /** Der letzte Versuch kam nicht auf das Gerät. */
  failed: boolean
  /** Inzwischen vorhandener Wert dieser Person (anderes Fenster), sonst leer. */
  existing: string
  /** Gesetzt bei errechnetem Leitwert: die Rohwerte erfasst der Gruppentest, nicht diese Karte. */
  groupHref?: string
  onAbsent?: () => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState<number | null>(() => readDraft(draftKey)[athleteId] ?? null)
  // Kurz nach dem Personenwechsel (oder wenn plötzlich ein Wert da ist) ist die Taste sichtbar gesperrt.
  const [held, setHeld] = useState(() => Date.now() < holdUntil)
  const [seen, setSeen] = useState(existing)
  if (seen !== existing) {
    setSeen(existing)
    if (existing) setHeld(true)
  }
  useEffect(() => {
    if (!held) return
    const timer = setTimeout(() => setHeld(false), 800)
    return () => clearTimeout(timer)
  }, [held])
  const issues = valueIssues(test, test.primaryMetric, value)
  const errors = issues.filter((i) => i.severity === 'error')
  const ready = value != null && !hasErrors(issues) && !locked && !held
  const fields = variantFieldsOf(test.slug)
  const stated = statedVariants({ testSlug: test.slug, values: variant as Record<string, number> })

  return (
    <form
      className="group/entry deep-card scroll-mt-24 p-5 sm:p-6 max-[359px]:p-3.5"
      data-testid="station-entry"
      aria-label={t('testDay.entry')}
      onSubmit={(e) => {
        e.preventDefault()
        if (ready) onSave(value)
      }}
    >
      <p className="eyebrow max-[359px]:sr-only">{t('testDay.entry')}</p>
      <p className="mt-2 max-[359px]:mt-0 text-[28px] leading-tight font-bold tracking-[-0.02em] [overflow-wrap:anywhere] hyphens-auto" data-testid="station-entry-name"><PersonName name={name} /></p>
      <p className="mt-2 max-[359px]:mt-0 text-[14px] text-[color:var(--k-deep-soft)]">{stationLabel}</p>
      {note && <p role="status" className="mt-2 text-[14px] font-semibold text-[#FFD9A0]" data-testid="station-entry-stray">{note}</p>}

      {!locked && methodChoicesFor(test.slug).length > 0 && (
        <Fold summary={method ? `${t('protocol.method')}: ${t(`protocol.methods.${method}`)}` : null}>
          <MethodField slug={test.slug} value={method} onChange={onMethod} />
        </Fold>
      )}

      {!locked && fields.length > 0 && (
        <Fold summary={stated.length === fields.length ? stated.map((v) => `${t(`fields.${v.key}`)}: ${t(`variants.${v.key}.${v.value}`)}`).join(' · ') : null}>
          <VariantFields slug={test.slug} values={variant} onChange={onVariant} />
        </Fold>
      )}

      {!groupHref && <>
      <label className="mt-4 flex items-baseline justify-center gap-2 rounded-[20px] border border-[color:color-mix(in_srgb,var(--k-deep-soft)_65%,var(--k-deep))]! px-4 py-4 focus-within:border-[color:var(--k-deep-accent)]! focus-within:outline-3 focus-within:outline-[color:var(--k-deep-accent)]">
        <span className="sr-only">{t('testDay.valueLabel', { unit: test.primaryUnit })}</span>
        <DecimalInput
          value={value}
          step={0.1}
          disabled={!!locked}
          aria-invalid={errors.length > 0 || undefined}
          onValue={(next) => {
            setHeld(false)
            setValue(next)
            writeDraftEntry(draftKey, athleteId, next)
            if (next == null) onClear()
          }}
          placeholder="—"
          size={5}
          // Den Fokusring trägt der Rahmen; ein zweiter am Feld wäre doppelt.
          className="readout min-h-14 w-full min-w-0 bg-transparent text-right text-[52px] leading-none font-bold outline-none placeholder:text-white/45 focus-visible:outline-none!"
        />
        <span aria-hidden className="w-1/3 shrink-0 text-[22px] font-semibold [overflow-wrap:anywhere]">{test.primaryUnit}</span>
      </label>
      <NumberHint className="group-has-[[data-number-state=invalid]]/entry:block text-[#FFD9A0]" />
      {errors.length > 0 && (
        <p role="alert" className="mt-2 text-[13px] font-semibold text-[#FFD9A0]">{errors.map((i) => t(i.messageKey, i.values)).join(' · ')}</p>
      )}
      </>}

      {failed && (
        <p role="alert" className="mt-3 text-[14px] font-semibold text-[#FFD9A0]" data-testid="station-entry-failed">{t('testDay.notSaved')}</p>
      )}
      {existing && (
        <p role="status" className="mt-3 text-[14px] font-semibold text-[#FFD9A0]" data-testid="station-entry-existing">{t('testDay.valueExists', { value: existing })}</p>
      )}

      {locked ? (
        <div className="mt-4">
          <p role="status" className="text-[14px] font-semibold text-[#FFD9A0]">
            {t('kiosk.blocked')}
            {!locked.mayRecord && ` · ${t(`consent.state.${locked.state}`)}`}
          </p>
          {!locked.mayRecord && (
            <Button variant="primary" size="lg" className="mt-3 w-full" onClick={onGrant}>
              {t('consent.grant')}
            </Button>
          )}
        </div>
      ) : groupHref ? (
        <Button asChild variant="primary" size="lg" className="mt-4 w-full">
          <Link to={groupHref} data-testid="station-entry-raw">
            {t('testDay.capture')}
            <ArrowRight size={18} aria-hidden className="shrink-0" />
          </Link>
        </Button>
      ) : (
        // Schmal nur «Speichern»; wessen Wert, steht gross darüber und im zugänglichen Namen.
        <Button type="submit" variant="primary" size="lg" className="mt-4 w-full [overflow-wrap:anywhere]" disabled={!ready} aria-label={existing ? t('testDay.saveAgain') : t('testDay.saveFor', { name })} data-testid="station-entry-save">
          {existing ? (
            <span>{t('testDay.saveAgain')}</span>
          ) : (
            <>
              <span className="sm:hidden">{t('actions.save')}</span>
              <span className="hidden sm:inline">{t('testDay.saveFor', { name })}</span>
            </>
          )}
          <ArrowRight size={18} aria-hidden className="shrink-0" />
        </Button>
      )}
      {onAbsent && (
        <button type="button" onClick={onAbsent} disabled={held} className="disabled:opacity-45 mt-2 min-h-11 w-full text-center text-[15px] underline-offset-4 hover:underline" data-testid="station-entry-absent">
          {t('testDay.markAbsent')}
        </button>
      )}
    </form>
  )
}

/**
 * Verfahren oder Variante: offen, solange nichts gewählt ist; nach der Wahl
 * eine Zeile, damit Wertfeld und Taste auf dem Telefon nach oben rücken.
 */
function Fold({ summary, children }: { summary: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(!summary)
  const [seen, setSeen] = useState(summary)
  // Pfeiltasten am geschlossenen Auswahlfeld melden jeden Schritt: dann offen lassen.
  const byKey = useRef(false)
  if (seen !== summary) {
    setSeen(summary)
    if (!byKey.current) setOpen(!summary)
  }
  return (
    <details
      className="mt-4 on-page rounded-[18px] bg-surface text-ink"
      open={open}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLSelectElement) byKey.current = true
      }}
      onPointerDown={() => {
        byKey.current = false
      }}
    >
      {/* Ohne Wahl ist der Block offen und braucht keine Zeile darüber. */}
      <summary
        className={summary ? 'flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden' : 'hidden'}
        onClick={(e) => {
          e.preventDefault()
          if (summary) setOpen((v) => !v)
        }}
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">{summary}</span>
        <ChevronDown size={16} aria-hidden className="shrink-0" />
      </summary>
      <div className="p-3">{children}</div>
    </details>
  )
}
