import { useEffect, useMemo, useState } from 'react'
import { dueTests } from '@/domain/reminders'
import { reminderSettingsOf } from '@/features/shared/profileContext'
import { agendaDates } from '@/domain/pushAgenda'
import { PUSH_CHANGED, pushFlag, settlePush, syncPushAgenda, syncPushDue } from '@/lib/pushDevice'
import { useAppData } from '@/lib/store/AppDataProvider'
import { localDay } from '@/domain/diary'

/**
 * Meldet dem Server das nächste Fälligkeitsdatum und die Erinnerungstage für
 * Wettkampf und Testtermin — und nur diese Daten.
 *
 * Läuft nur, wenn Push auf diesem Gerät eingeschaltet ist. Sind Erinnerungen
 * aus oder ist nichts gemessen, wird das Datum gelöscht. In der Demo bleibt
 * stehen, was der Server vom eigenen Bestand weiss: Beispieldaten hätten es sonst
 * ersetzt.
 */
export function usePushDueSync(): void {
  const { data, mode } = useAppData()
  const demo = mode === 'demo'
  const next = useMemo(() => {
    const settings = reminderSettingsOf(data.profile)
    if (!settings.remindersEnabled) return null
    const dates = dueTests(data.results, settings).map((d) => d.dueOn).sort()
    return dates[0] ?? null
  }, [data.results, data.profile])

  // Erinnerungstage für Wettkampf (Vortag) und den nächsten geplanten Testtermin.
  const agenda = useMemo(() => agendaDates({ profile: data.profile, assessments: data.assessments }, localDay()), [data.profile, data.assessments])

  // Was vom letzten Abmelden oder von einem anderen Konto noch offen ist.
  useEffect(() => {
    const settle = () => void settlePush().catch(() => undefined)
    settle()
    window.addEventListener('online', settle)
    return () => window.removeEventListener('online', settle)
  }, [])

  const [epoch, setEpoch] = useState(0)
  useEffect(() => {
    const bump = () => setEpoch((n) => n + 1)
    window.addEventListener(PUSH_CHANGED, bump)
    return () => window.removeEventListener(PUSH_CHANGED, bump)
  }, [])

  useEffect(() => {
    if (demo || !pushFlag()) return
    void syncPushDue(next).catch(() => undefined)
  }, [demo, next, epoch])

  useEffect(() => {
    if (demo || !pushFlag()) return
    void syncPushAgenda('competition', agenda.competition).catch(() => undefined)
    void syncPushAgenda('assessment', agenda.assessment).catch(() => undefined)
  }, [demo, agenda.competition, agenda.assessment, epoch])
}
