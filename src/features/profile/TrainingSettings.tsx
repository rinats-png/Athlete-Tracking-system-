import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { setVoiceEnabled, voiceEnabled } from '@/lib/workoutCues'
import { setStartWithCard, startWithCard } from '@/lib/workoutPrefs'

/**
 * Einstellungen zum Training auf diesem Gerät (Mehr → Einstellungen):
 * Ansagen (Ton und Stimme, derselbe Schalter wie vor Uhr und Lauf) und
 * «mit Karte starten» (docs/training-starten.md, F6): für Trainer, Tablet
 * oder Kiosk öffnen Kraft, Schritt- und Zeituhr dann in der Karte statt im
 * Vollbild. Beides sind Gerätevorlieben, keine Daten über den Athleten.
 */
export function TrainingSettings() {
  const { t } = useTranslation()
  const [voice, setVoice] = useState(voiceEnabled)
  const [card, setCard] = useState(startWithCard)
  const row = 'flex min-h-11 items-start gap-3 text-[14px]'
  return (
    <Panel data-testid="training-settings">
      <PanelHeader title={t('profile.training.title')} />
      <div className="space-y-2 px-4 pb-4">
        <label className={row}>
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} data-testid="settings-voice" className="mt-0.5 size-5 shrink-0" />
          <span>{t('workout.voice')}</span>
        </label>
        <label className={row}>
          <input type="checkbox" checked={card} onChange={(e) => { setCard(e.target.checked); setStartWithCard(e.target.checked) }} data-testid="settings-start-card" className="mt-0.5 size-5 shrink-0" />
          <span>
            {t('profile.training.startCard')}
            <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('profile.training.startCardHint')}</span>
          </span>
        </label>
      </div>
    </Panel>
  )
}
