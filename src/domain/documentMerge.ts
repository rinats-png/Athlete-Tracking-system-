import type { StoredAthlete } from '@/lib/store/localStore'
import { SENSITIVE_OBSERVATION_KEYS } from '@/domain/sensitiveData'
import { FOCUS_HARD_LIMIT } from '@/domain/trainingFocus'
import { CALIBRATION_MAX } from '@/domain/motionRecord'
import { REFERENCE_MAX } from '@/domain/referenceRecord'

/**
 * Zwei Stände desselben Athleten zusammenführen — ohne Eintrag zu verlieren.
 *
 * Der Abgleich behandelt das Dokument als Ganzes (docs/architecture.md). Wer
 * bei einem Konflikt eine Seite wählt, entscheidet damit über Angaben, die es
 * nur einmal gibt (Name, Profil, Notiz). Eine Messung, die nur auf der anderen
 * Seite steht, ist kein Widerspruch und darf dabei nicht verschwinden.
 *
 * Rein: kein Speicher, kein Netz. Gibt neue Objekte zurück, ändert nichts.
 */

/** Alles ausser den Zeitreihen und der Gesundheitsschicht; die liegen nicht im Dokument. */
const byId = <T extends { id: string }>(e: T) => e.id

/** `winner` zuerst, dazu was nur `loser` hat — bis zur Obergrenze des Schemas. */
function union<T>(winner: T[], loser: T[], key: (e: T) => string, max = Infinity, skip: ReadonlySet<string> = new Set()): T[] {
  const known = new Set(winner.map(key))
  const extra = loser.filter((e) => !known.has(key(e)) && !skip.has(key(e)))
  return extra.length === 0 ? winner : [...winner, ...extra.slice(0, Math.max(0, max - winner.length))]
}

/** Leere Felder (`null`, fehlt, '') aus dem anderen Stand füllen. */
function fill<T extends object>(winner: T, loser: T | undefined): T {
  if (!loser) return winner
  const out = { ...winner }
  for (const key of Object.keys(loser) as (keyof T)[]) {
    if (out[key] == null || (out[key] as unknown) === '') out[key] = loser[key]
  }
  return out
}

type Completion = StoredAthlete['trainingBlocks'][number]['completions'][number]
const completionKey = (c: Completion) => `${c.sessionId}|${c.day}|${c.planDay ?? ''}`

/**
 * Den Stand vom Konto übernehmen, wenn hier nichts am Dokument geändert wurde.
 *
 * Ohne Einwilligung stehen gesundheitsnahe Angaben nur auf diesem Gerät (der
 * Abgleich filtert sie, `athleteWithoutSensitive`). Sie kommen aus dem
 * eigenen Stand dazu — sonst löschte das Übernehmen, was der Server nie hatte.
 * Zeitreihen und Gesundheitsschicht setzt der Bestand selbst ein
 * (`mergeAthletes`), aus dem Stand im Augenblick des Schreibens.
 */
export function adoptRemote(own: StoredAthlete, remote: StoredAthlete, withSensitive: boolean): StoredAthlete {
  if (withSensitive) return remote
  const biometrics = new Map(own.biometrics.map((b) => [b.id, b]))
  const assessments = new Map(own.assessments.map((a) => [a.id, a]))
  const blocks = new Map(own.trainingBlocks.map((b) => [b.id, b]))
  const sensitive = new Set(SENSITIVE_OBSERVATION_KEYS)
  return {
    ...remote,
    profile: { ...remote.profile, restingHr: remote.profile.restingHr ?? own.profile.restingHr },
    biometrics: remote.biometrics.map((b) => {
      const mine = biometrics.get(b.id)
      return mine ? { ...b, bodyFatPercent: b.bodyFatPercent ?? mine.bodyFatPercent, restingHr: b.restingHr ?? mine.restingHr } : b
    }),
    assessments: remote.assessments.map((a) => ({ ...a, readiness: a.readiness ?? assessments.get(a.id)?.readiness ?? null })),
    observations: union(remote.observations, own.observations.filter((o) => sensitive.has(o.key)), byId),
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
 * Einen Konflikt auflösen: `winner` gilt, wo beide etwas anderes sagen; was nur
 * `loser` hat, kommt dazu. Was `winner` nachweislich gelöscht hat (Änderungs-
 * nachweis), kommt nicht zurück.
 *
 * Ein laufender Plan, den nur `loser` hat, kommt abgeschlossen dazu, wenn
 * `winner` selbst einen laufenden hat — es läuft immer nur einer.
 */
export function mergeConflict(winner: StoredAthlete, loser: StoredAthlete): StoredAthlete {
  const gone = new Set(winner.audit.flatMap((e) => (e.action === 'deleted' && e.entityId ? [e.entityId] : [])))
  const days = new Map(loser.biometrics.map((b) => [b.measuredOn, b]))
  const blocks = new Map(loser.trainingBlocks.map((b) => [b.id, b]))
  const running = winner.trainingBlocks.some((b) => b.status === 'active')
  return {
    ...winner,
    name: winner.name || loser.name,
    notes: winner.notes || loser.notes,
    profile: fill(winner.profile, loser.profile),
    biometrics: union(
      winner.biometrics.map((b) => fill(b, days.get(b.measuredOn))),
      loser.biometrics.filter((b) => !gone.has(b.id)),
      (b) => b.measuredOn,
    ).slice().sort((a, b) => b.measuredOn.localeCompare(a.measuredOn)),
    assessments: union(winner.assessments, loser.assessments, byId, Infinity, gone)
      .map((a) => ({ ...a, readiness: a.readiness ?? loser.assessments.find((l) => l.id === a.id)?.readiness ?? null }))
      .sort((a, b) => b.performedOn.localeCompare(a.performedOn)),
    results: union(winner.results, loser.results, byId, Infinity, gone)
      .slice()
      .sort((a, b) => Date.parse(b.performedAt) - Date.parse(a.performedAt)),
    observations: union(winner.observations, loser.observations, byId, Infinity, gone),
    trainingBlocks: union(
      winner.trainingBlocks.map((b) => {
        const other = new Map((blocks.get(b.id)?.completions ?? []).map((c) => [completionKey(c), c]))
        const own = b.completions.map((c) => (c.pain || !other.get(completionKey(c))?.pain ? c : { ...c, pain: true }))
        return { ...b, completions: union(own, [...other.values()], completionKey, 600) }
      }),
      loser.trainingBlocks.map((b) => (running && b.status === 'active' ? { ...b, status: 'closed' as const } : b)),
      byId,
    ),
    planTemplates: union(winner.planTemplates, loser.planTemplates, byId, 20),
    customExercises: union(winner.customExercises, loser.customExercises, byId, 50),
    focuses: union(winner.focuses, loser.focuses, byId, FOCUS_HARD_LIMIT, gone),
    motionEntries: union(winner.motionEntries, loser.motionEntries, byId, 200),
    calibrations: union(winner.calibrations, loser.calibrations, byId, CALIBRATION_MAX),
    referenceReps: union(winner.referenceReps, loser.referenceReps, byId, REFERENCE_MAX),
    insightState: union(winner.insightState, loser.insightState, (s) => s.key, 500),
    diaryFields: union(winner.diaryFields, loser.diaryFields, (f) => f),
    audit: union(winner.audit, loser.audit, byId).slice().sort((a, b) => b.at.localeCompare(a.at)),
  }
}
