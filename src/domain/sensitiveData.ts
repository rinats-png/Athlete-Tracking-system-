import type { StoredAthlete, StoredDecision, StoredDiaryEntry } from '@/lib/store/localStore'
import { dropStamps, withStamp } from './entryStamps'
import { isSensitiveKey, only } from './syncDay'
import { fieldsOf, type Entry } from './syncRecords'

/**
 * Angaben, die Gesundheitsdaten im Sinne von Art. 9 DSGVO sein können — und
 * was davon ohne ausdrückliche Einwilligung das Gerät verlässt.
 *
 * WARUM ES DAS GIBT: Seit das Konto Pflicht ist und der Abgleich von selbst
 * läuft (13.10.2026), ist das Einschalten des Abgleichs keine Einwilligung
 * mehr. Für sportliche Messwerte reicht der Vertrag (Art. 6 Abs. 1 lit. b).
 * Für Angaben, die etwas über den Körper jenseits der Leistung sagen —
 * Schlaf, Stress, Herzfrequenz, Körperfett, Beschwerden — braucht es eine
 * ausdrückliche Einwilligung (Art. 9 Abs. 2 lit. a). Ohne sie bleiben diese
 * Angaben auf dem Gerät; alles andere wird abgeglichen.
 *
 * NICHT HIER: die Gesundheitsschicht (Labor, Symptome, Zyklus, Medikation …)
 * und die Peak Week. Die gehen nie in den Abgleich, mit oder ohne diese
 * Einwilligung (`stripHealth` in lib/supabase/series.ts); sie haben ihren
 * eigenen, Ende-zu-Ende-verschlüsselten Weg.
 *
 * Bewusst eine LISTE MIT NAMEN statt einer Heuristik: was hier steht, steht
 * genauso in der Datenschutzerklärung und im Einwilligungstext. Wer ein neues
 * Feld dieser Art einführt, trägt es hier ein — der Prüffall
 * (tests/sensitiveConsent.spec.ts) hält die Liste fest.
 *
 * Rein: kein Speicher, kein Netz. Gibt neue Objekte zurück, ändert nichts.
 */

/** Beobachtungswerte, die gesundheitsnah sind (Kennungen aus data/observations.ts). */
export const SENSITIVE_OBSERVATION_KEYS: readonly string[] = [
  // Erholung: Labor, Muskelkater, Herzfrequenzvariabilität, Ruhepuls
  'ck_u_l',
  'doms',
  'hrv_rmssd_ms',
  'resting_hr_bpm',
  // Schlaf
  'sleep_h',
  // Körperzusammensetzung und Grundumsatz
  'fat_mass_percent',
  'lean_mass_kg',
  'dxa_fat_mass_percent',
  'bia_fat_mass_percent',
  'rmr_kcal_day',
]

/** Tagesangaben, die gesundheitsnah sind (Felder eines Tagebucheintrags). */
export const SENSITIVE_DIARY_FIELDS = ['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness'] as const

/**
 * Hinweise, deren Auslöser gesundheitsnah ist (`INSIGHT_RULES`): dass «Schlaf
 * weicht ab» an diesem Tag galt, verrät dasselbe wie der Schlafwert. Geführt
 * wird im Bestand nur der Merkstand (gesehen, verworfen) — auch der bleibt hier.
 */
export const SENSITIVE_INSIGHT_RULES: readonly string[] = ['sleep_deviation', 'hrv_deviation', 'rhr_deviation', 'load_plus_recovery', 'gi_issue_pattern']

/** Anlässe einer Entscheidung, die eine gesundheitsnahe Aussage sind (`DECISION_TRIGGERS`). */
export const SENSITIVE_DECISION_TRIGGERS: readonly string[] = ['sleep_below_baseline', 'energy_below_baseline', 'stress_above_baseline']

/** Für Texte und Prüffälle: die Bereiche, in einer festen Reihenfolge. */
export const SENSITIVE_CATEGORIES = ['wellbeing', 'heart', 'body', 'complaints'] as const
export type SensitiveCategory = (typeof SENSITIVE_CATEGORIES)[number]

/** Ein Tagebucheintrag ohne Schlaf, Energie, Stress, Muskelkater und Magen-Darm-Angaben. */
export function diaryWithoutSensitive(entry: StoredDiaryEntry): StoredDiaryEntry {
  return {
    ...entry,
    ...(Object.fromEntries(SENSITIVE_DIARY_FIELDS.map((key) => [key, null])) as Record<(typeof SENSITIVE_DIARY_FIELDS)[number], null>),
    sessions: entry.sessions.map((s) => ({ ...s, giScore: null, energyFeel: null })),
  }
}

export const sensitiveInsight = (state: { ruleId: string }): boolean => SENSITIVE_INSIGHT_RULES.includes(state.ruleId)
export const sensitiveMetric = (metric: StoredDecision['metric']): boolean => metric?.kind === 'diary' && (SENSITIVE_DIARY_FIELDS as readonly string[]).includes(metric.key)

/** Eine Entscheidung ohne gesundheitsnahen Anlass und ohne die Tagesangabe, an der sie sich misst. */
const unstamped = <T extends object>(value: T): T => withStamp(value as Entry, undefined) as T

export function decisionWithoutSensitive(d: StoredDecision): StoredDecision {
  const trigger = SENSITIVE_DECISION_TRIGGERS.includes(d.trigger)
  const metric = sensitiveMetric(d.metric)
  // Seine Kennung bleibt auch hier: Sonst schriebe jede Änderung am Zurückgehaltenen ins Konto.
  return trigger || metric ? unstamped({ ...d, ...(trigger ? { trigger: 'other' as const } : {}), ...(metric ? { metric: null } : {}) }) : d
}

/** Die gesundheitsnahen Felder eines Körperwerts und des Profils. */
export const SENSITIVE_BIOMETRICS = ['bodyFatPercent', 'restingHr'] as const
export const SENSITIVE_PROFILE = ['restingHr'] as const

/** Ob an einem Tagebuchtag oder Körperwert nach dem Filtern noch etwas steht. */
export const showsNothing = (area: 'diary' | 'biometrics', entry: object): boolean => fieldsOf(area, entry as Entry).size === 0

/**
 * Ein Athlet ohne gesundheitsnahe Angaben — das Dokument, das ohne
 * Einwilligung auf den Server geht. Gewicht, Grösse, Maximalpuls (für Zonen),
 * Messwerte und Pläne bleiben; sie sind Leistungs- und Trainingsdaten. Ein
 * Körperwert, an dem danach nichts mehr steht, ist keiner.
 */
export function athleteWithoutSensitive(athlete: StoredAthlete): StoredAthlete {
  const sensitive = new Set(SENSITIVE_OBSERVATION_KEYS)
  return {
    ...athlete,
    // Auch ihre Kennungen bleiben hier.
    profile: dropStamps('profile', { ...athlete.profile, restingHr: null }, athlete.profile, SENSITIVE_PROFILE),
    biometrics: athlete.biometrics.map((b) => dropStamps('biometrics', { ...b, bodyFatPercent: null, restingHr: null }, b, SENSITIVE_BIOMETRICS)).filter((b) => !showsNothing('biometrics', b)),
    assessments: athlete.assessments.map((a) => (a.readiness ? unstamped({ ...a, readiness: null }) : a)),
    observations: athlete.observations.filter((o) => !sensitive.has(o.key)),
    diary: athlete.diary.map(diaryWithoutSensitive),
    tage: athlete.tage && Object.fromEntries(Object.entries(athlete.tage).map(([day, lists]) => [day, only(lists, (key) => !isSensitiveKey(key))])),
    decisions: athlete.decisions.map(decisionWithoutSensitive),
    insightState: athlete.insightState.filter((s) => !sensitiveInsight(s)),
    trainingBlocks: athlete.trainingBlocks.map((b) => ({
      ...b,
      completions: b.completions.map((c) => ({ ...c, avgHr: null, maxHr: null, pain: false })),
    })),
  }
}

/** Antwort des Servers auf die Frage nach der Einwilligung; `null` = keine Auskunft. */
export type SensitiveConsentAnswer = 'granted' | 'withdrawn' | 'none' | null

/**
 * Was ein Abgleich mit gesundheitsnahen Angaben tut:
 *
 *   with    Einwilligung liegt vor: sie gehen mit wie alles andere.
 *   hold    Sie bleiben auf BEIDEN Seiten, wie sie sind. Das Gerät schickt
 *           keine und löscht keine; schreibt es einen Eintrag, der dort welche
 *           trägt, gehen sie unverändert mit zurück.
 *   strip   Räumen nach einem ausdrücklichen Widerruf: der eigene Bestand auf
 *           dem Server wird ohne sie neu geschrieben. Dieses Gerät behält sie.
 *
 * WAS EIN GERÄT NICHT SENDEN DARF, DARF ES AUCH NIE LÖSCHEN. Nicht gefragt,
 * andere Fassung, keine Auskunft oder ein fremder Bestand heisst deshalb
 * `hold` — eine fehlende Einwilligung ist kein Auftrag zu löschen, und im Team
 * hängen an demselben Bestand auch Angaben, für die ein anderer eingewilligt
 * hat. Geräumt wird je WIDERRUF einmal (`cleaned`), egal von welchem Gerät: was
 * danach dort steht, hat jemand mit gültiger Einwilligung geschrieben — ein
 * zweites Gerät des Inhabers darf es nicht löschen.
 */
export type SensitiveRule = 'with' | 'hold' | 'strip'

export function sensitiveRule(consent: SensitiveConsentAnswer, ownPool: boolean, cleaned: boolean): SensitiveRule {
  if (consent === 'granted') return 'with'
  return consent === 'withdrawn' && ownPool && !cleaned ? 'strip' : 'hold'
}
