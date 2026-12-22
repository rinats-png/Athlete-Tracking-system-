import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import { RowGroup } from '@/components/ui/Row'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { jumpEntryWithheld } from '@/domain/jump'
import { barLossLine, type BarLossLine } from '@/domain/barPath'
import type { StoredMotionEntry } from '@/lib/store/localStore'

/**
 * Gespeicherte Lauf-, Hantel- oder Sprunganalysen (ab Schema 48, Sprung ab 49): die letzten Einträge
 * einer Art, je mit Datum, Kennzahlen, Kennzeichen «nicht validiert» und der
 * Fassung der Auswertung. Löschbar.
 *
 * Ab Schema 49 gespeicherte Zusätze (R12.9) erscheinen hier mit (R12.19f —
 * vorher gespeichert, aber nirgends gezeigt): beim Lauf Perspektive und
 * Umgebung (`gait.pro`), bei der Hantel die eingetragene Last (`loadKg`).
 *
 * BEWUSST KEIN VERGLEICH: keine Pfeile, keine Differenz, kein «besser». Ein
 * Vergleich zwischen Tagen bräuchte einen Messfehler aus echten Videos
 * (Regel 7); bis dahin stehen die Werte nur mit Datum untereinander.
 */
export const MOTION_LIST_LIMIT = 10

export function MotionEntryList({ entries, kind, onDelete, exerciseName }: {
  entries: StoredMotionEntry[]
  kind: StoredMotionEntry['kind']
  onDelete: (id: string) => void
  exerciseName?: (id: string) => string | null
}) {
  const { t } = useTranslation()
  const locale = useLocale()
  const list = entries
    .filter((e) => e.kind === kind)
    .sort((a, b) => (a.measuredAt < b.measuredAt ? 1 : -1))
    .slice(0, MOTION_LIST_LIMIT)
  if (list.length === 0) return null
  const n = (v: number, d: number) => formatNumber(v, locale, d)
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

  const parts = (e: StoredMotionEntry): string[] => {
    if (e.kind === 'gait') {
      const g = e.gait
      return [
        g.cadence ? t('motionLog.gait.cadence', { value: n(g.cadence.value, 0), band: n(g.cadence.band, 1) }) : null,
        g.contactTimeMs ? t('motionLog.gait.contact', { value: n(g.contactTimeMs.value, 0), band: n(g.contactTimeMs.band, 0) }) : null,
        g.footStrike ? t('motionLog.gait.strike', { value: n(g.footStrike.value, 1), band: n(g.footStrike.band, 1) }) : null,
        g.stepLengthM ? t('motionLog.gait.step', { value: n(g.stepLengthM.value, 2), band: n(g.stepLengthM.band, 2) }) : null,
        g.pro ? t('motionLog.gait.view', { view: t(`gait.view.${g.pro.view}`) }) : null,
        g.pro?.setting ? t(`gait.setting.${g.pro.setting}`) : null,
        t('motionLog.fps', { fps: n(g.frameRate, 0) }),
      ].filter((x): x is string => !!x)
    }
    if (e.kind === 'jump') {
      // Sprungauswertung (ab Schema 49): Test, Zahl der Sprünge, Höhe des ersten gezeigten Sprungs mit Band
      // (Standweitsprung: Weite); fehlt der Wert, steht der Grund da — nie eine Zahl.
      const j = e.jump
      const height = j.test === 'slj' ? null : j.reps.find((r) => r.heightCm)?.heightCm ?? null
      const distance = j.test === 'slj' ? j.distanceCm : null
      const withheld = jumpEntryWithheld(j)
      return [
        t(`jump.testName.${j.test}`),
        t('motionLog.jump.jumps', { n: j.reps.length }),
        height ? t('motionLog.jump.height', { value: n(height.value, 1), lo: n(height.lo, 1), hi: n(height.hi, 1) }) : null,
        distance ? t('motionLog.jump.distance', { value: n(distance.value, 0), lo: n(distance.lo, 0), hi: n(distance.hi, 0) }) : null,
        withheld ? (withheld === 'no_calibration' ? t('motionLog.jump.noCalibration') : t(`jump.result.omit.${withheld}`)) : null,
        t('motionLog.fps', { fps: n(j.realFps, 0) }),
      ].filter((x): x is string => !!x)
    }
    const b = e.barPath
    const loss = b.velocityLoss
    // Tempoverlust der Hantel (R12.19c): «letzte am schnellsten» statt «im Messfehler (±0)».
    const lossText = (l: BarLossLine): string | null =>
      l.key === 'fastest' ? t('motionLog.bar.lossFastest') : l.key === 'noise' ? t('motionLog.bar.lossNoise', { band: n(l.band, 0) }) : l.key === 'loss' ? t('motionLog.bar.loss', { percent: n(l.percent, 0), band: n(l.band, 0) }) : null
    const name = b.exerciseId && exerciseName ? exerciseName(b.exerciseId) : null
    return [
      name,
      t('motionLog.bar.reps', { n: b.reps }),
      b.loadKg != null ? t('motionLog.bar.load', { kg: n(b.loadKg, b.loadKg % 1 === 0 ? 0 : 1) }) : null,
      lossText(barLossLine(loss)),
      b.meanVelocity.length > 0 ? t('motionLog.bar.velocity', { values: b.meanVelocity.map((v) => n(v, 2)).join(' · ') }) : null,
      t('motionLog.fps', { fps: n(b.fps, 0) }),
    ].filter((x): x is string => !!x)
  }

  return (
    <RowGroup title={t('motionLog.title')} testId={`motion-list-${kind}`}>
      {list.map((e) => (
        <div key={e.id} className="flex min-h-11 items-start gap-3 py-3" data-testid="motion-entry">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] text-ink">
              {when(e.measuredAt)}
              <span className="ml-2 rounded-pill bg-[var(--k-tone-note)] px-2 py-0.5 text-[12px] font-semibold text-[var(--k-tone-note-ink)]" data-testid="motion-entry-unvalidated">
                {t('motionLog.unvalidated')}
              </span>
            </p>
            <p className="mt-0.5 text-[13px] text-ink-secondary">{parts(e).join(' · ')}</p>
            <p className="mt-0.5 text-[12px] text-ink-muted">{t('motionLog.version', { version: e.analysisVersion })}</p>
          </div>
          <button
            type="button"
            onClick={() => onDelete(e.id)}
            aria-label={`${t('motionLog.delete')}: ${when(e.measuredAt)}`}
            className="grid size-11 shrink-0 place-items-center text-ink-muted hover:text-ink"
            data-testid="motion-entry-delete"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        </div>
      ))}
    </RowGroup>
  )
}

/** Knopf «Zusammenfassung speichern» mit Hinweis, was gespeichert wird. */
export function MotionSaveButton({ saved, onSave, testId }: { saved: boolean; onSave: () => void; testId: string }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-1.5">
      <Button variant="primary" size="md" onClick={onSave} disabled={saved} data-testid={testId}>
        {saved ? t('motionLog.saved') : t('motionLog.save')}
      </Button>
      <p className="text-[12px] text-ink-muted">{t('motionLog.saveNote')}</p>
    </div>
  )
}
