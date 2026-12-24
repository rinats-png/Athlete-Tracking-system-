import type { StoredAthlete } from '@/lib/store/localStore'
import { dropStamps, keepStamps } from '@/domain/entryStamps'
import { SENSITIVE_BIOMETRICS, SENSITIVE_PROFILE, SENSITIVE_DECISION_TRIGGERS, SENSITIVE_OBSERVATION_KEYS, sensitiveInsight, sensitiveMetric, showsNothing } from '@/domain/sensitiveData'
import { markKey } from '@/domain/syncRecords'

type Diary = StoredAthlete['diary'][number]
type Biometric = StoredAthlete['biometrics'][number]
type Observation = StoredAthlete['observations'][number]
type Completion = StoredAthlete['trainingBlocks'][number]['completions'][number]
type Decision = StoredAthlete['decisions'][number]
type Insight = StoredAthlete['insightState'][number]
const completionKey = (c: Completion) => `${c.sessionId}|${c.day}|${c.planDay ?? ''}`
const sensitive = new Set(SENSITIVE_OBSERVATION_KEYS)

/** Ein Tagebuchtag mit den gesundheitsnahen Angaben aus `from`, wo er selbst keine trägt. */
export function withPrivateDiary(e: Diary, from: Diary): Diary {
  const sessions = new Map(from.sessions.map((s) => [s.id, s]))
  return {
    ...e,
    sleepHours: e.sleepHours ?? from.sleepHours,
    sleepQuality: e.sleepQuality ?? from.sleepQuality,
    energy: e.energy ?? from.energy,
    stress: e.stress ?? from.stress,
    soreness: e.soreness ?? from.soreness,
    sessions: e.sessions.map((s) => {
      const old = sessions.get(s.id)
      return old ? { ...s, giScore: s.giScore ?? old.giScore, energyFeel: s.energyFeel ?? old.energyFeel } : s
    }),
  }
}

/** Mit dem Zurückgehaltenen blieb die Kennung des ganzen Datensatzes hier (`sensitiveData.ts`): Mit ihm kommt sie wieder. */
const stampFrom = (d: { eintrag?: string }, from: { eintrag?: string }) => (!d.eintrag && from.eintrag ? { eintrag: from.eintrag } : {})

/** Eine Entscheidung mit dem gesundheitsnahen Anlass und Messwert aus `from`, wo sie selbst keinen nennt. */
export function withPrivateDecision(d: Decision, from: Decision): Decision {
  const trigger = d.trigger === 'other' && SENSITIVE_DECISION_TRIGGERS.includes(from.trigger)
  const metric = d.metric == null && sensitiveMetric(from.metric)
  return trigger || metric ? { ...d, ...(trigger ? { trigger: from.trigger } : {}), ...(metric ? { metric: from.metric } : {}), ...stampFrom(d, from) } : d
}

/** Merkstände gesundheitsnaher Hinweise bleiben, wo sie stehen; die Reihenfolge ist die von `mergeDocuments`. */
function withPrivateInsights(remote: Insight[], own: Insight[]): Insight[] {
  const there = new Set(remote.map((s) => s.key))
  const hidden = own.filter((s) => sensitiveInsight(s) && !there.has(s.key))
  return hidden.length === 0 ? remote : [...remote, ...hidden].sort((a, b) => a.key.localeCompare(b.key)).slice(0, 500)
}

/** Nur die gesundheitsnahen Angaben eines Tages; `null`, wenn er keine trägt. */
export function privateDiary(e: Diary): Diary | null {
  if (e.sleepHours == null && e.sleepQuality == null && e.energy == null && e.stress == null && e.soreness == null) return null
  return { ...e, weightKg: null, steps: null, adherence: null, note: '', sessions: [] }
}

/** Körperwerte, die in `there` fehlen: gelöscht wurde dort nur, was dort zu sehen war. */
function hiddenBiometrics(own: Biometric[], there: ReadonlySet<string>): Biometric[] {
  return own.flatMap((b) => {
    if (there.has(b.measuredOn)) return []
    if (showsNothing('biometrics', { ...b, bodyFatPercent: null, restingHr: null })) return [b]
    return b.bodyFatPercent != null || b.restingHr != null ? [dropStamps('biometrics', { ...b, bodyWeightKg: null }, b, ['bodyWeightKg'])] : []
  })
}

/** Gesundheitsnahe Beobachtungen behalten ihren Platz in der Liste; so entsteht aus dem Zurücksetzen keine Änderung. */
function weave(own: Observation[], remote: Observation[]): Observation[] {
  const rest = [...remote]
  const out: Observation[] = []
  for (const o of own) {
    const at = rest.findIndex((r) => r.id === o.id)
    if (at >= 0) out.push(...rest.splice(at, 1))
    else if (sensitive.has(o.key)) out.push(o)
  }
  return [...out, ...rest]
}

/**
 * Gesundheitsnahe Angaben zurücksetzen, die `remote` nicht trägt.
 *
 * Ohne Einwilligung vergleicht der Abgleich Stände OHNE diese Angaben
 * (`athleteWithoutSensitive`). Bevor das Ergebnis gespeichert wird, kommen sie
 * aus dem ungefilterten Stand derselben Seite (`own`) dazu — sonst löschte der
 * Abgleich, was er gar nicht verglichen hat. Das gilt für das Gerät und für
 * den Server ({@link keepHidden}).
 *
 * Wer einen Termin, eine Einheit oder einen ganzen Plan löscht, löscht ihn mit
 * allem, was daran hängt. Ein Tag im Tagebuch und ein Körperwert dagegen sind
 * nur Datumsfächer: dort bleibt stehen, was der Löschende nicht sah.
 */
export function adoptRemote(own: StoredAthlete, remote: StoredAthlete, withSensitive: boolean): StoredAthlete {
  if (withSensitive) return remote
  // Je Tag ein Körperwert; die Kennung kann auf einem anderen Gerät eine andere sein.
  const biometrics = new Map(own.biometrics.map((b) => [b.measuredOn, b]))
  const assessments = new Map(own.assessments.map((a) => [a.id, a]))
  const blocks = new Map(own.trainingBlocks.map((b) => [b.id, b]))
  const days = new Set(remote.diary.map((e) => e.day))
  const diary = new Map(own.diary.map((e) => [e.day, e]))
  const decisions = new Map(own.decisions.map((d) => [d.id, d]))
  const hidden = hiddenBiometrics(own.biometrics, new Set(remote.biometrics.map((b) => b.measuredOn)))
  const measured = remote.biometrics.map((b) => {
    const mine = biometrics.get(b.measuredOn)
    return mine ? keepStamps('biometrics', { ...b, bodyFatPercent: b.bodyFatPercent ?? mine.bodyFatPercent, restingHr: b.restingHr ?? mine.restingHr }, b, mine, SENSITIVE_BIOMETRICS) : b
  })
  return {
    ...remote,
    // Die Listen des Tagebuchs reisen nie im Dokument.
    tage: own.tage,
    profile: keepStamps('profile', { ...remote.profile, restingHr: remote.profile.restingHr ?? own.profile.restingHr }, remote.profile, own.profile, SENSITIVE_PROFILE),
    biometrics: hidden.length === 0 ? measured : [...measured, ...hidden].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn)),
    assessments: remote.assessments.map((a) => {
      const mine = assessments.get(a.id)
      return !a.readiness && mine?.readiness ? { ...a, readiness: mine.readiness, ...stampFrom(a, mine) } : a
    }),
    observations: weave(own.observations, remote.observations),
    insightState: withPrivateInsights(remote.insightState, own.insightState),
    decisions: remote.decisions.map((d) => {
      const mine = decisions.get(d.id)
      return mine ? withPrivateDecision(d, mine) : d
    }),
    diary: [
      ...remote.diary.map((e) => {
        const mine = diary.get(e.day)
        return mine ? withPrivateDiary(e, mine) : e
      }),
      // Dort gelöscht, hier stehen Schlaf oder Befinden, die nie oben waren: die bleiben.
      ...own.diary.flatMap((e) => (days.has(e.day) ? [] : (privateDiary(e) ?? []))),
    ],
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

/**
 * Das Dokument, das ein Gerät ohne Einwilligung schreibt: der abgeglichene
 * Stand `next` samt den gesundheitsnahen Angaben, die schon auf dem Server
 * stehen (`there`, ungefiltert). Löschmarken von Einträgen, die deshalb stehen
 * bleiben, sind wieder die von dort.
 */
export function keepHidden(there: StoredAthlete, next: StoredAthlete): StoredAthlete {
  const out = adoptRemote(there, next, false)
  const shown = new Set(next.biometrics.map((b) => b.measuredOn))
  const hidden = new Set([
    ...there.observations.filter((o) => sensitive.has(o.key)).map((o) => `observations/${o.id}`),
    ...out.biometrics.filter((b) => !shown.has(b.measuredOn)).map((b) => `biometrics/${b.measuredOn}`),
  ])
  if (!next.deletions.some((m) => hidden.has(markKey(m)))) return out
  const marks = new Map(there.deletions.map((m) => [markKey(m), m]))
  return { ...out, deletions: next.deletions.flatMap((m) => (hidden.has(markKey(m)) ? (marks.get(markKey(m)) ?? []) : m)) }
}
