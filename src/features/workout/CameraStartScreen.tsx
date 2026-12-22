import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SlidersHorizontal, X } from 'lucide-react'
import { customSession } from '@/domain/freeSession'
import { CameraExerciseList } from './CameraExerciseList'
import { useCalibrations } from './useCalibrations'

/**
 * Schnellstart «Kamera»: eine Übung wählen, für die es eine Zählregel gibt
 * (Regelkatalog `data/cameraExercises.ts`, sonst das Bewegungsmuster der
 * Übungsdatenbank). Dazu die Übungen, die nur der Katalog kennt (Sit-up,
 * Crunch, Hampelmann). Daraus wird ein freies Training mit drei Sätzen; der
 * Player öffnet die Kamera sofort. Die Liste teilt sich der Schnellstart mit
 * dem Echtgeräte-Prüfmodus (`CameraExerciseList`).
 */
export function CameraStartScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { latest: calibrated } = useCalibrations()

  const start = (id: string, name: string) => {
    const session = customSession(`free-${Date.now().toString(36)}`, name, [{ exerciseId: id, name, sets: 3, reps: null }])
    navigate('/plan/frei', { state: { session, camera: true } })
  }

  return (
    <div data-testid="camera-start">
      <Link to="/plan" className="mb-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-accent-text"><X size={16} aria-hidden />{t('workout.close')}</Link>
      <h1 className="font-display text-[34px] leading-none font-semibold">{t('workout.camera.startTitle')}</h1>
      <p className="mt-1 text-[14px] text-ink-secondary">{t('workout.camera.startIntro')}</p>
      {/* Kalibrierung (R12.7): freiwillig — der Zähler arbeitet auch ohne. */}
      <Link to="/plan/kamera/kalibrierung" data-testid="calib-link" className="mt-3 flex min-h-11 items-center gap-2 text-[14px] text-accent-text">
        <SlidersHorizontal size={16} aria-hidden />
        <span>{calibrated.length ? t('calib.linkDone', { views: calibrated.map((c) => t(`calib.viewName.${c.view}`)).join(', ') }) : t('calib.link')}</span>
      </Link>
      {/* Die Zählung kann danebenliegen; der Weg ohne Kamera steht daneben. */}
      <p className="mt-2 text-[13px] text-ink-secondary" data-testid="camera-estimate">{t('prep.cameraEstimate')}</p>
      <Link to="/plan/frei/neu" data-testid="camera-manual" className="flex min-h-11 items-center text-[14px] text-accent-text underline underline-offset-2">
        {t('prep.cameraManual')}
      </Link>
      <CameraExerciseList onPick={(e) => start(e.id, e.name)} />
      <p className="mt-3 text-[12px] text-ink-muted">{t('workout.camera.privacy')}</p>
    </div>
  )
}

export default CameraStartScreen
