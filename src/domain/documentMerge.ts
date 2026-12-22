import type { StoredAthlete } from '@/lib/store/localStore'
import { SENSITIVE_OBSERVATION_KEYS } from '@/domain/sensitiveData'

type Completion = StoredAthlete['trainingBlocks'][number]['completions'][number]
const completionKey = (c: Completion) => `${c.sessionId}|${c.day}|${c.planDay ?? ''}`

const privateOnly = (e: StoredAthlete['diary'][number]) => e.sleepHours != null || e.sleepQuality != null || e.energy != null || e.stress != null || e.soreness != null

/**
 * Gesundheitsnahe Angaben zurücksetzen, die nur auf diesem Gerät stehen.
 *
 * Ohne Einwilligung vergleicht der Abgleich Stände OHNE diese Angaben
 * (`athleteWithoutSensitive`). Bevor das Ergebnis hier gespeichert wird,
 * kommen sie aus dem eigenen Stand dazu — sonst löschte der Abgleich, was der
 * Server nie hatte.
 */
export function adoptRemote(own: StoredAthlete, remote: StoredAthlete, withSensitive: boolean): StoredAthlete {
  if (withSensitive) return remote
  // Je Tag ein Körperwert; die Kennung kann auf einem anderen Gerät eine andere sein.
  const biometrics = new Map(own.biometrics.map((b) => [b.measuredOn, b]))
  const assessments = new Map(own.assessments.map((a) => [a.id, a]))
  const blocks = new Map(own.trainingBlocks.map((b) => [b.id, b]))
  const sensitive = new Set(SENSITIVE_OBSERVATION_KEYS)
  const known = new Set(remote.observations.map((o) => o.id))
  const days = new Set(remote.diary.map((e) => e.day))
  const diary = new Map(own.diary.map((e) => [e.day, e]))
  return {
    ...remote,
    profile: { ...remote.profile, restingHr: remote.profile.restingHr ?? own.profile.restingHr },
    biometrics: remote.biometrics.map((b) => {
      const mine = biometrics.get(b.measuredOn)
      return mine ? { ...b, bodyFatPercent: b.bodyFatPercent ?? mine.bodyFatPercent, restingHr: b.restingHr ?? mine.restingHr } : b
    }),
    assessments: remote.assessments.map((a) => ({ ...a, readiness: a.readiness ?? assessments.get(a.id)?.readiness ?? null })),
    observations: [...remote.observations, ...own.observations.filter((o) => sensitive.has(o.key) && !known.has(o.id))],
    diary: [...remote.diary.map((e) => {
      const mine = diary.get(e.day)
      if (!mine) return e
      const sessions = new Map(mine.sessions.map((s) => [s.id, s]))
      return {
        ...e,
        sleepHours: e.sleepHours ?? mine.sleepHours,
        sleepQuality: e.sleepQuality ?? mine.sleepQuality,
        energy: e.energy ?? mine.energy,
        stress: e.stress ?? mine.stress,
        soreness: e.soreness ?? mine.soreness,
        sessions: e.sessions.map((s) => {
          const old = sessions.get(s.id)
          return old ? { ...s, giScore: s.giScore ?? old.giScore, energyFeel: s.energyFeel ?? old.energyFeel } : s
        }),
      }
    }),
    // Dort gelöscht, hier stehen Schlaf oder Befinden, die nie oben waren: die bleiben.
    ...own.diary.filter((e) => !days.has(e.day) && privateOnly(e)).map((e) => ({ ...e, weightKg: null, steps: null, adherence: null, note: '', sessions: [] }))],
    trainingBlocks: remote.trainingBlocks.map((b) => {
      const mine = new Map((blocks.get(b.id)?.completions ?? []).map((c) => [completionKey(c), c]))
      return {
        ...b,
        completions: b.completions.map((c) => {
          const own = mine.get(completionKey(c))
          return own ? { ...c, avgHr: c.avgHr ?? own.avgHr, maxHr: c.maxHr ?? own.maxHr, pain: c.pain || own.pain } : c
        }),
      }
    }),
  }
}
