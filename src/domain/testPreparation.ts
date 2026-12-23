import { TEST_FIT, TEST_TIMES, type ExtraTime, type OwnTime, type Seconds, type TestFit } from '@/data/testPreparation'
import { lowEffortIsFine, startsWithoutConfirmation } from '@/domain/testEffort'

/**
 * Zeitbedarf und Eignung vor dem Test, nur aus der eigenen Anleitung.
 * `null` heisst: die Anleitung gibt es nicht her, dann entfällt die Zeile.
 */

export interface TimeSpan {
  /** Fehlt bei «bis zu». */
  lo: number | null
  hi: number
  unit: 's' | 'min'
}

const PARTS = ['warmup', 'ease', 'test', 'pause', 'after'] as const
export type TimePart = (typeof PARTS)[number]

export interface TimeNeeded {
  /** Summe aller genannten Zeiten; `null`, wenn die Anleitung keine nennt. */
  total: TimeSpan | null
  parts: { key: TimePart; span: TimeSpan }[]
  own: OwnTime | null
  /** Die Anleitung sagt «mindestens». */
  atLeast: boolean
  /** Maximaler Test, dessen Anleitung kein Aufwärmen nennt: Die Angabe sagt es dazu, statt zu kurz zu wirken. */
  noWarmup: boolean
  extra: readonly ExtraTime[]
}

const bounds = (s: Seconds): readonly [number, number] => (typeof s === 'number' ? [s, s] : s)

/** Einzelteil: volle Minuten als Minuten, sonst Sekunden, damit nichts gerundet wird. */
function partSpan([lo, hi]: readonly [number, number]): TimeSpan {
  const minutes = hi >= 120 && lo % 60 === 0 && hi % 60 === 0
  const by = minutes ? 60 : 1
  return { lo: lo === 0 ? null : lo / by, hi: hi / by, unit: minutes ? 'min' : 's' }
}

/** Summe: unter zwei Minuten und fest in Sekunden, sonst auf Minuten gerundet. */
function totalSpan([lo, hi]: readonly [number, number]): TimeSpan {
  if (lo === hi && hi < 120) return { lo, hi, unit: 's' }
  const min = (s: number) => Math.max(1, Math.round(s / 60))
  return { lo: lo === 0 ? null : min(lo), hi: min(hi), unit: 'min' }
}

export function timeNeeded(slug: string): TimeNeeded | null {
  const time = TEST_TIMES.get(slug)
  if (!time) return null
  const given = PARTS.flatMap((key) => (time[key] == null ? [] : [{ key, range: bounds(time[key]) }]))
  const sum = given.reduce<[number, number]>(([lo, hi], { range }) => [lo + range[0], hi + range[1]], [0, 0])
  // «Höchstens sechs Versuche» nennt keine Untergrenze, auch nicht mit Aufwärmen davor.
  const openBelow = time.pause != null && bounds(time.pause)[0] === 0
  return {
    total: given.length ? { ...totalSpan(sum), ...(openBelow ? { lo: null } : {}) } : null,
    parts: given.map(({ key, range }) => ({ key, span: partSpan(range) })),
    own: time.own ?? null,
    atLeast: time.atLeast ?? false,
    noWarmup: time.warmup == null && !time.extra?.includes('warmup') && !startsWithoutConfirmation(slug),
    extra: time.extra ?? [],
  }
}

export interface Suitability extends TestFit {
  /** Braucht Geräte oder Personal, die es meist nur in einem Institut gibt (`setting: 'lab'`). */
  lab: boolean
  /** Körperlicher Test, der laut Anleitung nicht an die Leistungsgrenze geht. Hat keine Bestätigung, deshalb steht der Schutzhinweis hier. */
  submaximal: boolean
}

/**
 * Nur, was für diesen Test etwas Eigenes sagt; sonst `null`, und die Zeile
 * entfällt. Der allgemeine Schutzhinweis steht vor der Bestätigung im Test;
 * wo es keine gibt, hier.
 */
export function suitabilityOf(test: { slug: string; setting?: 'field' | 'lab' }): Suitability | null {
  const own: TestFit | undefined = TEST_FIT[test.slug]
  const lab = test.setting === 'lab'
  // Ohne die zwei Reaktionstests: Sie belasten nicht.
  const submaximal = startsWithoutConfirmation(test.slug) && lowEffortIsFine(test.slug)
  return own || lab || submaximal ? { ...own, lab, submaximal } : null
}
