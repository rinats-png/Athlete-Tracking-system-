import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ReviewMark, useReviewState } from '@/features/plan/ReviewMark'
import { Library, PenLine, Timer, Video, Wrench } from 'lucide-react'
import { Row, RowGroup, RowThumb } from '@/components/ui/Row'
import { Thumb } from '@/components/ui/PhotoCard'
import { TrainingHero } from '@/features/plan/TrainingHero'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planMode } from '@/domain/planMode'
import { openToDo, shownBlock, type Occurrence } from '@/domain/trainingBlock'
import { lockedPlan, openPlan } from '@/domain/selfMadePlan'
import { PlanLockedNotice } from '@/features/plan/PlanLockedNotice'
import { sessionThumbImage } from '@/data/visuals'
import { sessionName } from '@/features/plan/planText'
import { SearchEntry } from '@/features/search/SearchEntry'
import { localDay } from '@/domain/diary'
import { PhotoTile } from '@/components/ui/PhotoHero'
import { motivFuer } from '@/data/motive'

/**
 * Training starten: ein Ort für alles, was man heute tun kann.
 *
 * Aus dem Plan: die Einheiten von heute, verpasste und die der nächsten zwei
 * Wochen. Jede lässt sich jetzt durchführen; der Player hakt dann ihren
 * Termin ab (`planDay`), egal an welchem Tag trainiert wurde.
 *
 * Ohne Plan: etwas eintragen (Trainingslog), eine Einheit aus dem Katalog
 * wählen oder eine eigene zusammenstellen. Das zählt als Training, hakt aber
 * keinen Termin ab.
 */
export function TrainingStartScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { trainingBlocks } = useAppData()
  // Ohne Plan-Schalter (`off`): nur selbst erstellte Pläne, ohne Katalog und Programme.
  const mode = planMode(import.meta.env?.VITE_TRAINING_PLAN)
  const off = mode === 'off'
  const active = trainingBlocks.find((b) => b.status === 'active') ?? null
  const block = openPlan(active, mode)
  const locked = lockedPlan(active ?? shownBlock(trainingBlocks), mode)
  const stored = off && trainingBlocks.length > 0
  const today = localDay()
  const todo = useMemo(() => (block ? openToDo(block, today) : null), [block, today])
  const review = useReviewState(block)

  const dateText = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' })
  const occ = (o: Occurrence) => `/plan/heute?s=${encodeURIComponent(o.session.id)}&d=${o.planned}`
  const day = (o: Occurrence) => (o.date === today ? t('start.today') : dateText(o.date))
  const row = (o: Occurrence) => (
    <li key={`${o.session.id}|${o.planned}`} className="flex min-h-[72px] items-center gap-3 py-2.5">
      <span className="[--cutout-glow:radial-gradient(closest-side,light-dark(transparent,rgb(255_255_255/0.34)),light-dark(transparent,rgb(255_255_255/0.14))_72%,transparent)]"><Thumb src={sessionThumbImage(o.session)} className="size-14" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] leading-snug font-semibold hyphens-auto [overflow-wrap:anywhere]">{sessionName(o.session, t)}</span>
        <span className="block text-[13px] text-ink-secondary">{day(o)}</span>
      </span>
      <Link to={occ(o)} data-testid={`start-occ-${o.session.id}-${o.planned}`} className="inline-flex min-h-11 items-center rounded-pill border border-accent px-4 text-[13px] font-semibold text-accent-text">
        {t('player.start')}
      </Link>
    </li>
  )
  const group = (key: 'today' | 'missed' | 'upcoming', list: Occurrence[]) =>
    list.length > 0 && (
      <div data-testid={`start-${key}`} className="mb-4">
        <h2 className="section-title">{t(`start.${key}`)}</h2>
        <ul className="divide-y divide-line border-b border-line">{list.map(row)}</ul>
      </div>
    )
  // Die erste Einheit von heute ist die Hauptaktion (Bildkarte); weitere stehen als Zeilen darunter.
  const first = todo?.today[0] ?? null
  const nothing = !todo || todo.today.length + todo.missed.length + todo.upcoming.length === 0
  const running = !locked && block != null
  // Ohne laufenden Plan trägt der häufigste Weg — selbst zusammenstellen — die Karte. Sonst steht er unten als Zeile.
  const buildLeads = !first && !off && !locked && !running

  return (
    <div data-testid="training-start">
      <ScreenHeader eyebrow={t('tr17.train')} title={t('tr17.howToday')} />
      <SearchEntry testId="start-search" className="mb-4" />

      <div className="lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="min-w-0 empty:hidden">
          {locked ? (
            <PlanLockedNotice block={locked} />
          ) : running && todo ? (
            <div data-testid="start-plan" className="mb-6">
              {review === 'unreviewed' && <div className="mb-3"><ReviewMark state={review} testId="start-unreviewed" /></div>}
              {first && (
                <div data-testid="start-today" className="mb-4">
                  <TrainingHero
                    chip={t('start.today')}
                    title={sessionName(first.session, t)}
                    to={occ(first)}
                    go={t('planHub.start')}
                    goTestId={`start-occ-${first.session.id}-${first.planned}`}
                  />
                  {todo.today.length > 1 && <ul className="divide-y divide-line border-b border-line">{todo.today.slice(1).map(row)}</ul>}
                </div>
              )}
              {group('missed', todo.missed)}
              {group('upcoming', todo.upcoming)}
              {nothing && <p className="mb-3 text-[15px] text-ink-secondary">{t('start.allDone')}</p>}
              <p className="text-[12px] text-ink-muted">{t('start.countsHint')}</p>
            </div>
          ) : buildLeads ? (
            <div className="mb-3">
              <TrainingHero chip={t('tr17.noPlanChip')} title={t('tr17.weights')} sub={t('tr17.weightsSub')} to="/plan/frei/neu" go={t('tr17.createUnit')} goTestId="start-build" />
            </div>
          ) : null}
        </div>

        <div className="min-w-0">
          <section className="mb-4">
            <h2 className="section-title mb-[11px]">{t('tr17.quickStart')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <PhotoTile to="/plan/lauf" testId="start-run" motiv={motivFuer({ sport: 'run_5k_discipline', ansicht: 'kachel' })} title={t('tr17.run')} />
              <PhotoTile to="/plan/uhr" testId="start-rounds" motiv={motivFuer({ sport: 'boxing', ansicht: 'kachel' })} title={t('tr17.fightRounds')} />
            </div>
            <RowGroup className="mt-3">
              <Row to="/plan/uhr?format=intervals" testId="start-timer" lead={<RowThumb><Timer aria-hidden /></RowThumb>} title={t('tr17.intervalTimer')} />
              <Row to="/plan/kamera" testId="start-camera" lead={<RowThumb><Video aria-hidden /></RowThumb>} title={t('tr17.camera')} />
            </RowGroup>
          </section>
          {/* Die Wege, der häufigste zuerst. Was oben als Karte steht, fehlt hier. */}
          <RowGroup flat title={running ? t('start.free') : undefined} testId="start-free" className="mb-4">
            {!(buildLeads && !locked && !(running && todo)) && <Row to="/plan/frei/neu" testId="start-build" lead={<RowThumb><Wrench aria-hidden /></RowThumb>} title={t('start.build')} sub={t('start.buildSub')} />}
            <Row to="/training?neu=1" testId="start-log" lead={<RowThumb><PenLine aria-hidden /></RowThumb>} title={t('start.log')} sub={t('start.logSub')} />
            {!off && <Row to="/plan/frei/katalog" testId="start-catalog" lead={<RowThumb><Library aria-hidden /></RowThumb>} title={t('start.catalog')} sub={t('start.catalogSub')} />}
          </RowGroup>

          {!locked && !running && (
            <div data-testid="start-plan">
              <div data-testid="start-no-block">
                <p className="text-[14px] leading-snug text-ink-secondary">{t(stored ? 'planOff.noneRunning' : 'start.none')}</p>
                <Link to={off ? (stored ? '/plan/block' : '/plan/eigen') : '/plan/programme'} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-accent-text underline underline-offset-4">{t(off ? (stored ? 'player.toBlock' : 'planOff.build') : 'planHub.empty.ready')}</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default TrainingStartScreen
