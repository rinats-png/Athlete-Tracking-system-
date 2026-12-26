import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { setVoiceEnabled, voiceEnabled } from '@/lib/workoutCues'
import { setSoundEnabled, soundEnabled } from '@/lib/endSignal'
import { animationsEnabled, setAnimationsEnabled } from '@/lib/animations'
import { setVoiceKind, voiceKind, type VoiceKind } from '@/lib/voiceClips'
import { defaultRestS, REST_CHOICES, setDefaultRestS, setStartWithCard, startWithCard } from '@/lib/workoutPrefs'

/**
 * Einstellungen zum Training auf diesem Gerät (Mehr → Einstellungen):
 * Ansagen (Ton und Stimme, derselbe Schalter wie vor Uhr und Lauf), die
 * Stimme der Ansagen (eingebaute Frauen- oder Männerstimme, sonst die des
 * Geräts, docs/stimmen.md) und
 * «mit Karte starten» (docs/training-starten.md, F6): für Trainer, Tablet
 * oder Kiosk öffnen Kraft, Schritt- und Zeituhr dann in der Karte statt im
 * Vollbild. Beides sind Gerätevorlieben, keine Daten über den Athleten.
 */
export function TrainingSettings() {
  const { t } = useTranslation()
  const [voice, setVoice] = useState(voiceEnabled)
  const [sound, setSound] = useState(soundEnabled)
  const [motion, setMotion] = useState(animationsEnabled)
  const [card, setCard] = useState(startWithCard)
  const [rest, setRest] = useState(defaultRestS)
  const [kind, setKind] = useState<VoiceKind>(voiceKind)
  const kinds: [VoiceKind, string][] = [['f', t('profile.training.voiceF')], ['m', t('profile.training.voiceM')], ['system', t('profile.training.voiceSystem')]]
  const row = 'flex min-h-11 items-start gap-3 text-[14px]'
  return (
    <Panel data-testid="training-settings">
      <PanelHeader title={t('profile.training.title')} />
      <div className="space-y-2 px-4 pb-4">
        <label className={row}>
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); setVoiceEnabled(e.target.checked) }} data-testid="settings-voice" className="mt-0.5 size-5 shrink-0" />
          <span>{t('workout.voice')}</span>
        </label>
        {voice && (
          <fieldset className="pl-8" data-testid="settings-voice-kind">
            <legend className="text-[13px] text-ink-secondary">{t('profile.training.voiceKind')}</legend>
            <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label={t('profile.training.voiceKind')}>
              {kinds.map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setVoiceKind(k) }} data-testid={`settings-voice-${k}`} className={kind === k ? 'min-h-11 rounded-pill bg-accent px-4 text-[14px] font-medium text-accent-ink' : 'min-h-11 rounded-pill border border-line bg-surface-raised px-4 text-[14px]'}>
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12px] text-ink-secondary">{t('profile.training.voiceHint')}</p>
          </fieldset>
        )}
        <label className={row}>
          <input type="checkbox" checked={sound} onChange={(e) => { setSound(e.target.checked); setSoundEnabled(e.target.checked) }} data-testid="settings-sound" className="mt-0.5 size-5 shrink-0" />
          <span>
            {t('profile.training.sound')}
            <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('profile.training.soundHint')}</span>
          </span>
        </label>
        <label className={row}>
          <input type="checkbox" checked={motion} onChange={(e) => { setMotion(e.target.checked); setAnimationsEnabled(e.target.checked) }} data-testid="settings-animations" className="mt-0.5 size-5 shrink-0" />
          <span>{t('profile.training.animations')}</span>
        </label>
        <label className={row}>
          <input type="checkbox" checked={card} onChange={(e) => { setCard(e.target.checked); setStartWithCard(e.target.checked) }} data-testid="settings-start-card" className="mt-0.5 size-5 shrink-0" />
          <span>
            {t('profile.training.startCard')}
            <span className="mt-0.5 block text-[12px] text-ink-secondary">{t('profile.training.startCardHint')}</span>
          </span>
        </label>
        <label className="block text-[14px]">
          {t('profile.training.rest')}
          <select value={rest} onChange={(e) => { setRest(Number(e.target.value)); setDefaultRestS(Number(e.target.value)) }} data-testid="settings-rest" className="mt-1.5 block h-12 w-40 max-w-full rounded-[14px] border border-line-strong bg-surface-raised px-3.5 text-[16px]">
            {REST_CHOICES.map((s) => <option key={s} value={s}>{s === 0 ? t('profile.training.restOff') : t('free.restN', { s })}</option>)}
          </select>
          <span className="mt-1.5 block text-[12px] text-ink-secondary">{t('profile.training.restHint')}</span>
        </label>
      </div>
    </Panel>
  )
}
