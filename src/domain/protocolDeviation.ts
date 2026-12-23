import type { ReferenceEntry } from '@/data/referenceModel'
import { getTest } from '@/data/testCatalog'
import { cites } from '@/domain/referenceClass'

/**
 * Vergleiche, die sichtbar bleiben, obwohl der Ablauf der Quelle von der App
 * abweicht oder nicht vollständig beschrieben ist. Neben ihnen steht immer
 * eine Zeile, die die Einzelheit nennt (`evaluation.deviation.<Test>`), bis
 * der Betreiber über den Vergleich entschieden hat.
 * Gebunden an Test und Quelle: Eine andere Quelle zum selben Test erbt den
 * Hinweis nicht. Beleg: Gegenlesung der Originalarbeiten vom 23.12.2026.
 */
export const PROTOCOL_DEVIATIONS: Readonly<Record<string, string>> = {
  pull_up_max_reps: '10.1007/s00421-021-04784-4',
  vertical_jump_reach: '10.1186/s13102-016-0059-4',
  judogi_chin_up_reps: '10.3390/jcm15135176',
  shuttle_5x5m: '10.3390/ijerph22030417',
  seated_med_ball_throw: '10.3389/fspor.2021.629453',
}

/** Schlüssel der Hinweiszeile zu diesem Vergleich, `null`, wo keine nötig ist. */
export function protocolDeviationKey(entry: Pick<ReferenceEntry, 'testSlug' | 'source'>): string | null {
  const doi = PROTOCOL_DEVIATIONS[entry.testSlug]
  return doi && entry.source.study.includes(doi) ? `evaluation.deviation.${entry.testSlug}` : null
}

/**
 * Versuche je Messung in der Quelle, wo sie von der App abweichen (Entscheidung 25).
 * Fehlt eine Quelle hier, nennt sie dieselbe Zahl wie die App, gar keine, oder der Hinweis sagt es schon.
 */
const SOURCE_ATTEMPTS: Readonly<Record<string, string>> = {
  'grip_strength 10.1007/s11357-021-00410-5': '2',
  'standing_broad_jump 10.3390/jcm15135176': '2',
  'standing_broad_jump 10.3389/fphys.2024.1502694': '2',
  'seated_med_ball_throw 10.3389/fspor.2021.629453': '2',
  'shuttle_5x5m 10.3390/ijerph22030417': '2',
  'squat_jump 10.7717/peerj.5937': '2',
  't_test_agility 10.1371/journal.pone.0264910': '2',
  'countermovement_jump 10.1111/sms.70322': '3–6',
}

/** Abweichende Versuchszahl zum Anzeigen; `null`, wo sie gleich ist oder die Quelle keine nennt. */
export function attemptsDiffer(entry: Pick<ReferenceEntry, 'testSlug' | 'source'>): { source: string; app: number } | null {
  const app = getTest(entry.testSlug)?.protocol.attempts
  const key = Object.keys(SOURCE_ATTEMPTS).find((k) => k.startsWith(`${entry.testSlug} `) && cites(entry, k.slice(entry.testSlug.length + 1)))
  return key && app != null && SOURCE_ATTEMPTS[key] !== String(app) ? { source: SOURCE_ATTEMPTS[key], app } : null
}
