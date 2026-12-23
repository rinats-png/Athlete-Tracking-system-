import type { ReferenceEntry } from '@/data/referenceModel'
import { getTest } from '@/data/testCatalog'
import { cites } from '@/domain/referenceClass'

/**
 * Vergleiche, die sichtbar bleiben, obwohl der Ablauf der Quelle von der App
 * abweicht oder nicht vollständig beschrieben ist. Neben ihnen steht immer
 * eine Zeile, die die Einzelheit nennt (`evaluation.deviation.<Schlüssel>`).
 * Gebunden an Test und Quelle: Eine andere Quelle zum selben Test erbt den
 * Hinweis nicht. `assumed`: Die Quelle schweigt, die Übereinstimmung mit der
 * App hat KYDON gesetzt; auch das steht dann dabei.
 * Belege: docs/forschung/GESETZTE-BEDINGUNGEN.md, Teil D.
 */
export const PROTOCOL_DEVIATIONS: readonly { test: string; source: string; key: string; assumed: boolean }[] = [
  { test: 'pull_up_max_reps', source: '10.1007/s00421-021-04784-4', key: 'pull_up_max_reps', assumed: false },
  { test: 'vertical_jump_reach', source: '10.1186/s13102-016-0059-4', key: 'vertical_jump_reach', assumed: true },
  { test: 'shuttle_5x5m', source: '10.3390/ijerph22030417', key: 'shuttle_5x5m', assumed: true },
  { test: 'seated_med_ball_throw', source: '10.3389/fspor.2021.629453', key: 'seated_med_ball_throw', assumed: true },
  { test: 'cooper_12min', source: '10.3389/fpubh.2017.00206', key: 'cooper_12min', assumed: true },
  { test: 'cooper_12min', source: '10.1007/s10266-022-00717-5', key: 'cooper_12min', assumed: true },
  { test: 'standing_broad_jump', source: '10.3389/fphys.2024.1502694', key: 'standing_broad_jump', assumed: true },
  { test: 'shuttle_5_10_5', source: '10.3390/children8090748', key: 'shuttle_5_10_5', assumed: true },
  { test: 'row_2000m', source: '10.3390/ijerph19138115', key: 'row_2000m_time', assumed: true },
  { test: 'row_2000m', source: '10.3390/jfmk11010039', key: 'row_2000m_power', assumed: true },
  { test: 'wingate_30s', source: '10.3389/fphys.2018.01619', key: 'wingate_30s', assumed: true },
  { test: 'inverted_row_max_reps', source: 'NCHS Data Brief', key: 'inverted_row_max_reps', assumed: true },
  { test: 'bench_press_1rm', source: '10.3390/jcm15135176', key: 'bench_press_1rm', assumed: true },
  { test: 'squat_jump', source: '10.7717/peerj.5937', key: 'squat_jump', assumed: true },
  { test: 'taaa_test', source: '10.1371/journal.pone.0264910', key: 'taaa_test', assumed: true },
]

const deviationOf = (entry: Pick<ReferenceEntry, 'testSlug' | 'source'>) =>
  PROTOCOL_DEVIATIONS.find((d) => d.test === entry.testSlug && entry.source.study.includes(d.source))

/** Schlüssel der Hinweiszeile zu diesem Vergleich, `null`, wo keine nötig ist. */
export function protocolDeviationKey(entry: Pick<ReferenceEntry, 'testSlug' | 'source'>): string | null {
  const found = deviationOf(entry)
  return found ? `evaluation.deviation.${found.key}` : null
}

/** Schweigt die Quelle, hat KYDON den gleichen Ablauf angenommen. */
export const protocolAssumed = (entry: Pick<ReferenceEntry, 'testSlug' | 'source'>): boolean => deviationOf(entry)?.assumed ?? false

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
