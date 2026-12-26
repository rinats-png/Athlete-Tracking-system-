import { useMemo, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, ExternalLink, Video } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { Disclosure, IconTile, RowGroup, Row, RowThumb } from '@/components/ui/Row'
import { barPathSuits } from '@/domain/barPath'
import { planMode } from '@/domain/planMode'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { resolveByName, substitutes } from '@/domain/library'
import { cn } from '@/lib/utils'
import { exerciseCutoutUrl, exerciseImageUrl, pictureProps } from '@/data/exerciseImages'
import { useExerciseText, useLibrary } from './useLibrary'
import { CoachPill, ComplexityDot } from './bits'
import { methodsForExercise } from '@/domain/builtInMethods'
import { BuiltInMethodNotes } from '@/features/shared/BuiltInMethodNotes'
import { SafetyNote } from './SafetyNote'
import { isSafetyKind } from '@/domain/exerciseCaution'
import { Dumbbell, ListOrdered, Plus, Repeat2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { InfoCard } from '@/features/shared/InfoCard'

/** Abschnitt direkt auf dem Grund, mit feiner Linie — keine Kartenwand. */
function Section({ title, children, testId, className }: { title: string; children: ReactNode; testId?: string; className?: string }) {
  return (
    <section className={cn('border-t border-line pt-4 pb-2', className)} data-testid={testId}>
      <h2 className="section-title mb-3">{title}</h2>
      {children}
    </section>
  )
}

/**
 * Übungsdetail: der kanonische Datensatz der Übungsdatenbank. Ausführung als
 * Schritte, Belastungshinweise oben («prüfen / Variante wählen», keine
 * Diagnose), erlaubte Eingabefelder, Varianten-Graph und Ersatz nach
 * Bewegungsmuster. Der Transfer-Text ist Recherche, keine geprüfte
 * Sportzuordnung — so steht es auch da.
 */
export function ExerciseDetailScreen() {
  const { id } = useParams()
  const { t } = useTranslation()
  const { exercises } = useLibrary()
  const e = exercises?.find((x) => x.id === id) ?? null
  const subs = useMemo(() => (e && exercises ? substitutes(e, exercises) : []), [e, exercises])
  const text = useExerciseText(e?.category, e?.id)

  if (!exercises) return <p className="text-[14px] text-ink-secondary" data-testid="lib-loading">{t('lib.loading')}</p>
  if (!e) return <EmptyState title={t('lib.notFound')} body={t('lib.notFoundBody')} />
  if (text === undefined) return <p className="text-[14px] text-ink-secondary" data-testid="lib-loading">{t('lib.loading')}</p>
  const x = text ?? { steps: [], cues: '', errors: '', muscles: '', abilities: '', sportsNote: '', transfer: '', sources: [], sportTransfer: null }

  // Sicherheitshinweise stehen im eigenen Kasten, nicht doppelt bei der Belastung.
  const load = e.caution.filter((c) => !isSafetyKind(c))
  // Die Bewegungsfolge (auf Schwarz) oder, ohne sie, der Freisteller; ohne beides keine Karte.
  const img = exerciseImageUrl(e.id)
  const cutout = img ? null : exerciseCutoutUrl(e.id)
  const variant = (name: string) => {
    const hit = resolveByName(name, exercises)
    return hit ? <Link to={`/plan/uebungen/${hit.id}`} className="text-accent-text underline underline-offset-2">{name}</Link> : <span>{name}</span>
  }

  return (
    <div data-testid="exercise-detail">
      <ScreenHeader eyebrow={[...new Set([e.equipment[0] ? t(`lib.eq.${e.equipment[0]}`) : t(`lib.cat.${e.category}`), t(`lib.cat.${e.category}`)])].join(' · ')} title={e.name} intro={e.section} />
      <InfoCard title={t(`lib.complexity.${e.complexity}`)} icon={<Dumbbell aria-hidden />} className="mb-3">{e.patterns.map((p) => t(`lib.pattern.${p}`)).join(' · ')}</InfoCard>
      <Notice className="mb-4">{t('tr17.exNote')}</Notice>
      {/* Ab 1024 px steht das Bild neben den Hinweisen. */}
      <div className={cn((img || cutout) && 'lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-x-6')}>
      {(img || cutout) && (
        <div className="deep-card k-testbild-grund mb-3 flex aspect-[3/2] w-full max-w-[680px] items-center lg:mb-4 justify-center" data-testid="ex-image">
          {img
            ? <img src={img} alt="" decoding="async" className="k-testbild size-full object-cover object-[50%_55%]" />
            : <img {...pictureProps(cutout!, 276)} alt="" decoding="async" className="h-full max-w-full object-contain py-3" />}
        </div>
      )}
      <div className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px]">
        <span className="inline-flex items-center gap-1.5 rounded-pill border border-line px-3 py-1"><ComplexityDot level={e.complexity} />{t(`lib.complexity.${e.complexity}`)}</span>
        <CoachPill gate={e.coachGate} />
        {e.coachGate === 'SELF_GUIDED_WITH_CUES' && <span className="rounded-pill border border-line px-3 py-1">{t('lib.coach.SELF_GUIDED_WITH_CUES')}</span>}
      </div>

      <BuiltInMethodNotes ids={methodsForExercise(e.id).map((m) => m.id)} testId="ex-method" open className="mb-4" />

      <SafetyNote ids={[e.id]} own={e.caution} testId="ex-safety" className="mb-4" />

      {load.length > 0 && (
        <div data-testid="ex-caution" className="mb-4 rounded-[14px] bg-[var(--k-tone-note)] text-[var(--k-tone-note-ink)] px-3 py-2 text-[13px]">
          <p className="mb-1 flex items-center gap-2 font-semibold"><AlertTriangle size={16} aria-hidden className="text-warning" />{t('lib.cautionTitle')}</p>
          <ul className="space-y-1 text-ink-secondary">{load.map((c) => <li key={c}>{t(`lib.caution.${c}`)}</li>)}</ul>
          <p className="mt-1 text-[12px] text-ink-muted">{t('lib.cautionNote')}</p>
        </div>
      )}

      {/* Langhantelübung mit senkrechtem Hantelweg: Messung aus einem Video (E3). */}
      {planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off' && barPathSuits(e) && (
        <Row to={`/plan/hantelweg?ex=${encodeURIComponent(e.id)}`} testId="ex-bar-path" className="mb-4" lead={<RowThumb><Video aria-hidden /></RowThumb>} title={t('barPath.entry')} sub={t('barPath.entrySub')} />
      )}
      </div>
      </div>

      <RowGroup title={t('tr17.preparation')} className="mb-3">
          <Disclosure title={t('tr17.execution')} sub={t('tr17.stepByStep')} lead={<IconTile><ListOrdered aria-hidden /></IconTile>} testId="ex-steps">
            <ol className="space-y-3 text-[15px] leading-snug">
              {x.steps.map((s, i) => (
                <li key={i} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-quiet text-[13px] font-bold text-accent-text tabular-nums">{i + 1}</span><span className="pt-1">{s}</span></li>
              ))}
            </ol>
            {x.cues && <p className="mt-3 text-[13px]"><span className="label-tag">{t('lib.cues')}</span><br />{x.cues}</p>}
            {x.errors && <p className="mt-3 text-[13px]"><span className="label-tag">{t('lib.errors')}</span><br />{x.errors}</p>}
        </Disclosure>
          <Disclosure title={t('tr17.variants')} lead={<IconTile><Repeat2 aria-hidden /></IconTile>} testId="ex-variants">
            <div className="space-y-2 text-[14px]">
              <p><span className="label-tag">{t('lib.regression')}</span><br />{e.regressions.length ? e.regressions.map((r, i) => <span key={r}>{i > 0 && ' · '}{variant(r)}</span>) : '—'}</p>
              <p><span className="label-tag">{t('lib.progression')}</span><br />{e.progressions.length ? e.progressions.map((r, i) => <span key={r}>{i > 0 && ' · '}{variant(r)}</span>) : '—'}</p>
            </div>
          </Disclosure>
      </RowGroup>
      {/* Winkel sind Technik, keine Dosis. */}
      {/\d/.test(`${x.steps.join(' ')} ${x.cues ?? ''} ${x.errors ?? ''}`.replace(/\d[\d–-]*\s*°/g, '')) && <p className="-mt-1 mb-3 text-[12px] text-ink-secondary" data-testid="ex-dose-note">{t('lib.doseNote')}</p>}
      <Button asChild variant="primary" size="lg" className="mb-4 w-full">
        <Link to="/plan/frei/neu" state={{ add: e.id }} data-testid="ex-add-unit">{t('tr17.addToUnit')}<Plus size={18} aria-hidden /></Link>
      </Button>

      <div className="grid gap-x-8 gap-y-2 lg:grid-cols-2">
        <div className="space-y-2">
          <Section title={t('lib.muscles')}>
            <div className="space-y-2 text-[14px]"><p>{x.muscles}</p><p className="text-ink-secondary">{x.abilities}</p></div>
          </Section>

          <Section title={t('lib.parameters')} testId="ex-params">
              <p className="mb-2 text-[12px] text-ink-secondary">{t('lib.parametersNote')}</p>
              <ul className="flex flex-wrap gap-2">{e.parameters.map((p) => <li key={p} className="rounded-pill border border-line px-3 py-1 text-[12px]">{t(`lib.param.${p}`)}</li>)}</ul>
              <p className="mt-3 text-[12px] text-ink-secondary">{t('lib.equipment')}: {e.equipment.map((q) => t(`lib.eq.${q}`)).join(', ')}</p>
              <p className="mt-1 text-[12px] text-ink-secondary">{t('lib.patterns')}: {e.patterns.map((p) => t(`lib.pattern.${p}`)).join(', ')}</p>
          </Section>

        </div>
      </div>

      <Section className="mt-2" title={t('lib.substitutes')} testId="ex-substitutes">
          <p className="mb-2 text-[12px] text-ink-secondary">{t('lib.substitutesNote')}</p>
          {subs.length === 0 ? <p className="text-[14px] text-ink-secondary">—</p> : (
            <ul>{subs.map((s) => <li key={s.id}><Link to={`/plan/uebungen/${s.id}`} className="flex min-h-11 items-center gap-2 text-[14px] text-accent-text underline-offset-2 hover:underline"><ComplexityDot level={s.complexity} />{s.name}</Link></li>)}</ul>
          )}
      </Section>

      <Section className="mt-2" title={t('lib.transfer')} testId="ex-transfer">
        <div className="space-y-3 text-[14px]">
          <p className="text-[12px] text-ink-secondary" data-testid="ex-transfer-note">{t('lib.transferNote')}</p>
          <p>{x.transfer}</p>
          {x.sportTransfer && (
            <div data-testid="ex-sport-transfer">
              <span className="label-tag">{t('lib.sportTransfer')}</span>
              <ul className="mt-1 flex flex-wrap gap-1.5">{x.sportTransfer.sports.map((s) => <li key={s} className="rounded-pill border border-line px-2.5 py-0.5 text-[12px]">{t(`lib.sportCode.${s}`)}</li>)}</ul>
              <p className="mt-1 text-[12px] text-ink-muted">{t('plan.evidence.specificity', { level: t(`plan.specificity.${x.sportTransfer.evidence}`) })} · {t('plan.review.unreviewed')} · {t('lib.sportTransferNote')}</p>
            </div>
          )}
          <p className="text-[13px] text-ink-secondary"><span className="label-tag">{t('lib.sportsNote')}</span><br />{x.sportsNote}</p>
          {x.sources.length > 0 && (
            <div>
              <span className="label-tag">{t('lib.sources')}</span>
              <ul className="mt-1 space-y-1">{x.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text underline underline-offset-2">{s.label}<ExternalLink size={12} aria-hidden /></a></li>)}</ul>
            </div>
          )}
        </div>
      </Section>
    </div>
  )
}

export default ExerciseDetailScreen
