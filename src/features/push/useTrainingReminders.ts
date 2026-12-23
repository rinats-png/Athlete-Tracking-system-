import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadExtra } from '@/i18n'
import { nachladen } from '@/lib/nachladen'
import { planMode } from '@/domain/planMode'
import { openPlan } from '@/domain/selfMadePlan'
import { PUSH_CHANGED, pushFlag, syncPushTraining } from '@/lib/pushDevice'
import { localInstant, localNow, localNotifyState, showLocalNotification } from '@/lib/trainingReminders'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Wie weit voraus die App lokal Zeitgeber stellt, solange sie offen ist. */
const LOCAL_WINDOW_MS = 24 * 3_600_000

/**
 * Erinnerung am Trainingstag (Schema 47, docs/kalender-erinnerung.md).
 *
 * Zwei Wege, nie beide zugleich:
 *  - Push ist auf dem Gerät an: die nächsten Erinnerungszeitpunkte gehen an
 *    den Server (nur Zeitpunkte, kein Inhalt); er schickt sie auch bei
 *    geschlossener App.
 *  - Push ist aus, Benachrichtigungen sind erlaubt: die App stellt lokale
 *    Zeitgeber — sie lösen nur aus, solange die App (der Tab) offen ist.
 *    Ein Service Worker kann ohne Server nicht zu einer Uhrzeit aufwachen.
 *
 * Die Rechnung (`domain/trainingReminder`) wird erst bei Bedarf nachgeladen:
 * die App-Hülle soll beim Start nicht den ganzen Trainingsbereich mitbringen.
 */
export function useTrainingReminders(): void {
  const { t } = useTranslation()
  const { trainingBlocks, mode } = useAppData()
  // Die Beispieldaten erinnern niemanden und ersetzen nicht, was der Server vom eigenen Plan weiss.
  const demo = mode === 'demo'
  // Ohne Plan-Schalter zählen nur selbst erstellte Pläne (`domain/selfMadePlan.ts`).
  const block = openPlan(trainingBlocks.find((b) => b.status === 'active') ?? null, planMode(import.meta.env?.VITE_TRAINING_PLAN))
  // Alle fünf Minuten neu rechnen: eine verstrichene Erinnerung fällt heraus, die nächste rückt nach.
  const [tick, setTick] = useState(() => localNow())
  useEffect(() => {
    const id = window.setInterval(() => setTick(localNow()), 5 * 60_000)
    const bump = () => setTick(localNow())
    window.addEventListener(PUSH_CHANGED, bump)
    return () => {
      window.clearInterval(id)
      window.removeEventListener(PUSH_CHANGED, bump)
    }
  }, [])

  const sent = useRef<string | null>(null)
  useEffect(() => {
    if (demo) return
    const push = pushFlag()
    if (!block?.reminder) {
      // Erinnerung aus oder kein Block: was beim Server lag, wird gelöscht (einmal).
      if (push && sent.current !== '') void syncPushTraining([]).then((ok) => ok && (sent.current = '')).catch(() => undefined)
      return
    }
    if (!push && localNotifyState() !== 'granted') return
    let alive = true
    const timers: number[] = []
    void import('@/domain/trainingReminder').then(({ upcomingReminders }) => {
      if (!alive) return
      const slots = upcomingReminders(block, tick)
      if (push) {
        // Push: Zeitpunkte an den Server, nur wenn sich etwas geändert hat.
        const key = slots.map((s) => `${s.day}T${s.at}`).join(',')
        if (sent.current === key) return
        void syncPushTraining(slots.map((s) => localInstant(s.day, s.at)))
          .then((ok) => ok && (sent.current = key))
          .catch(() => undefined)
        return
      }
      // Lokal: Zeitgeber für die nächsten 24 Stunden, solange die App offen ist.
      const now = Date.now()
      for (const s of slots) {
        const ms = localInstant(s.day, s.at).getTime() - now
        if (ms <= 0 || ms > LOCAL_WINDOW_MS) continue
        timers.push(
          window.setTimeout(() => {
            void nachladen(loadExtra).then(() => {
              const body = s.time ? t('cal.remind.notifyBodyAt', { time: s.time }) : t('cal.remind.notifyBody')
              return showLocalNotification(t('cal.remind.notifyTitle'), body, `kydon-training-${s.sessionId}-${s.planned}`, '/plan/heute')
            }).catch(() => undefined)
          }, ms),
        )
      }
    })
    return () => {
      alive = false
      timers.forEach((id) => window.clearTimeout(id))
    }
  }, [demo, block, tick, t])
}
