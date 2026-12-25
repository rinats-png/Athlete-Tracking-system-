import { notAborted } from '@/domain/protocolMatch'
import { HYROX_STATIONS, type HyroxStation } from '@/data/testCatalogRaceSim'
import { detectionLimit, ownScatter } from '@/domain/change'
import { assessQuality } from '@/domain/dataQuality'
import { localDay, resultDay } from '@/domain/diary'
import { comparableSims, durabilityPoints, durabilitySeries, DURABILITY_MIN_BASELINE, type DurabilitySource } from '@/domain/durability'
import type { InsightRule, RuleHit } from '@/domain/insightEngine'
import type { StoredResult } from '@/lib/store/localStore'

/**
 * Auswertung der Wettkampfsimulationen (Master-Spezifikation D7).
 *
 * HYROX: acht Läufe, acht Stationen, Roxzone. Daraus der Laufabfall, der
 * Anteil jeder Station an der Gesamtzeit und die Abweichung jeder Station
 * vom eigenen Median früherer Simulationen.
 *
 * KAMPFSPORT: Aktionen je Runde, der Abfall von der ersten zur letzten.
 *
 * KEINE NORMEN. Es gibt keine belastbaren Testnormen für eine Simulation
 * (references.ts, Lückenliste). Verglichen wird nur mit sich selbst, und
 * «langsamer/schneller» wird nur ausgesprochen, wenn es sechs vergleichbare
 * Simulationen gibt und BEIDE jüngsten auf derselben Seite weiter vom Median
 * der früheren liegen, als die eigene Streuung dieser Station erklärt
 * (Schwelle aus change.ts, mindestens 3 %) — sonst steht die Zahl ohne Urteil
 * da (§19 Regel 7).
 *
 * «GRÖSSTER ANTEIL» ist eine Beschreibung, kein Befund: die Station, die am
 * meisten Zeit kostet, ist nicht automatisch der Limiter — die Rudern-Station
 * dauert bei fast allen länger als die Schlitten. Deshalb steht daneben die
 * Station, die gegen die EIGENEN früheren Simulationen am weitesten zurückliegt.
 */

export const RACE_SIM_VERSION = '1.1.0'
/** So viele vergleichbare Simulationen braucht ein Stationsurteil: vier im Bezug und die zwei jüngsten. */
const STATION_MIN_SIMS = DURABILITY_MIN_BASELINE + 2

export type StationVerdict = 'slower' | 'faster' | 'within_noise' | 'no_history'

export interface StationRow {
  station: HyroxStation
  seconds: number
  /** Anteil an der Gesamtzeit in Prozent. */
  sharePct: number
  /** Median dieser Station im Bezug: ab sechs Simulationen ohne die zwei jüngsten. */
  ownMedian: number | null
  /** Abweichung vom eigenen Median in Prozent. Positiv = langsamer. */
  deltaPct: number | null
  /** Erkennbare Abweichung in Prozent, oder null ohne genug Vorlauf. */
  detectablePct: number | null
  verdict: StationVerdict
}

export interface HyroxBreakdown {
  resultId: string
  day: string
  runs: number[]
  stations: StationRow[]
  roxzone: number | null
  total: number
  runTotal: number
  stationTotal: number
  /** Läufe 7–8 gegen 1–2 in Prozent. Positiv = langsamer geworden. */
  runDecayPct: number
  /** Station mit dem grössten Zeitanteil — beschreibend. */
  largestShare: HyroxStation
  /** Station am weitesten über dem eigenen Median, jenseits der Streuung — oder null. */
  ownLimiter: HyroxStation | null
  /** Zahl der Simulationen im Bezug. */
  priorSims: number
  /** Die zweitjüngste Simulation, wenn sie das Urteil mitträgt — sonst null. */
  confirmation: { resultId: string; day: string; stations: number[] } | null
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function median(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

const round1 = (v: number) => Math.round(v * 10) / 10

function hyroxValues(r: StoredResult): { runs: number[]; stations: number[]; roxzone: number | null } | null {
  const runs = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => num(r.values[`run${n}Seconds`]))
  const stations = HYROX_STATIONS.map((s) => num(r.values[`${s}Seconds`]))
  if (runs.some((x) => x == null) || stations.some((x) => x == null)) return null
  return { runs: runs as number[], stations: stations as number[], roxzone: num(r.values.roxzoneSeconds) }
}

/** Die jüngste vollständige Simulation, gegen die vergleichbaren davor (gleiche Vorgaben, nicht fraglich). */
export function hyroxBreakdown(results: StoredResult[]): HyroxBreakdown | null {
  const complete = (list: StoredResult[]) =>
    list.map((r) => ({ r, v: hyroxValues(r) })).filter((x): x is { r: StoredResult; v: NonNullable<ReturnType<typeof hyroxValues>> } => x.v != null)
  let sims = complete(comparableSims(results))
  // Eine jüngere abgebrochene Simulation bleibt sichtbar: für sich, ohne Bezug und ohne Urteil.
  const abbruch = complete(results.filter((r) => r.testSlug === 'hyrox_simulation' && r.score != null && !notAborted(r)).sort((a, b) => a.performedAt.localeCompare(b.performedAt))).at(-1)
  if (abbruch && (!sims.length || abbruch.r.performedAt > sims.at(-1)!.r.performedAt)) sims = [abbruch]
  const last = sims.at(-1)
  if (!last) return null
  // Eine fragliche frühere Simulation ist kein Bezug; die jüngste bleibt immer sichtbar, dann ohne Urteil.
  const fraglich = (r: StoredResult) => assessQuality(r).status === 'questionable'
  // Je Kalendertag zählt nur die letzte: zwei am selben Tag bestätigen einander nicht.
  const dayOf = (r: StoredResult) => localDay(new Date(r.performedAt))
  const prior = [...new Map(sims.filter((x) => !fraglich(x.r) && dayOf(x.r) !== dayOf(last.r)).map((x) => [dayOf(x.r), x])).values()]
  const second = !fraglich(last.r) && prior.length + 1 >= STATION_MIN_SIMS ? prior.at(-1)! : null
  const reference = second ? prior.slice(0, -1) : prior
  const { runs, stations, roxzone } = last.v
  const runTotal = runs.reduce((a, b) => a + b, 0)
  const stationTotal = stations.reduce((a, b) => a + b, 0)
  const total = runTotal + stationTotal + (roxzone ?? 0)

  const rows: StationRow[] = HYROX_STATIONS.map((station, i) => {
    const seconds = stations[i]
    const history = reference.map((p) => p.v.stations[i])
    const ownMedian = median(history)
    const delta = (s: number) => (ownMedian == null || ownMedian <= 0 ? null : ((s - ownMedian) / ownMedian) * 100)
    const now = delta(seconds)
    let detectablePct: number | null = null
    let verdict: StationVerdict = ownMedian == null ? 'no_history' : 'within_noise'
    if (second && now != null) {
      // Streuung der Station in Prozent ihres Medians.
      const own = detectionLimit(ownScatter(history.map((h) => (h / ownMedian!) * 100)), history.length) ?? 0
      // 3 %: Festlegung von KYDON, keine Quelle. Zwei Simulationen, weil bei acht Stationen sonst fast jede fünfte Auswertung falsch «langsamer» meldet.
      const limit = Math.max(3, own)
      detectablePct = round1(limit)
      // Ungerundet vergleichen; ein Rest aus der Kommarechnung ist keine Überschreitung.
      const both = [now, delta(second.v.stations[i])!]
      if (both.every((d) => d > limit * (1 + 1e-9))) verdict = 'slower'
      else if (both.every((d) => d < -limit * (1 + 1e-9))) verdict = 'faster'
    }
    const deltaPct = now == null ? null : round1(now)
    return { station, seconds, sharePct: round1((seconds / total) * 100), ownMedian, deltaPct, detectablePct, verdict }
  })

  const largestShare = rows.reduce((a, b) => (b.seconds > a.seconds ? b : a)).station
  const slower = rows.filter((r) => r.verdict === 'slower').sort((a, b) => (b.deltaPct ?? 0) - (a.deltaPct ?? 0))
  const early = (runs[0] + runs[1]) / 2
  const late = (runs[6] + runs[7]) / 2

  return {
    resultId: last.r.id,
    day: resultDay(last.r.performedAt),
    runs,
    stations: rows,
    roxzone,
    total,
    runTotal,
    stationTotal,
    runDecayPct: round1(((late - early) / early) * 100),
    largestShare,
    ownLimiter: slower[0]?.station ?? null,
    priorSims: reference.length,
    confirmation: second ? { resultId: second.r.id, day: resultDay(second.r.performedAt), stations: second.v.stations } : null,
  }
}

export interface CombatBreakdown {
  resultId: string
  day: string
  rounds: number[]
  roundSeconds: number | null
  /** Letzte gegen erste Runde in Prozent. Positiv = weniger Aktionen am Ende. */
  decayPct: number | null
}

export function combatBreakdown(results: StoredResult[]): CombatBreakdown | null {
  const last = results
    .filter((r) => r.testSlug === 'combat_rounds')
    .sort((a, b) => a.performedAt.localeCompare(b.performedAt))
    .at(-1)
  if (!last) return null
  const v = last.values
  const rounds = [v.round1Actions, v.round2Actions, v.round3Actions, v.round4Actions, v.round5Actions].map(num).filter((x): x is number => x != null)
  // Mindestens 3 Runden und je 2 Läufe: Festlegung von KYDON, gleich wie in durability.ts.
  if (rounds.length < 3) return null
  return {
    resultId: last.id,
    day: resultDay(last.performedAt),
    rounds,
    roundSeconds: num(v.roundSeconds),
    decayPct: rounds[0] > 0 ? round1(((rounds[0] - rounds[rounds.length - 1]) / rounds[0]) * 100) : null,
  }
}

// --- Regeln -------------------------------------------------------------------

/**
 * Der Abfall über das Rennen bzw. die Runden nimmt zu: die beiden jüngsten
 * Simulationen liegen im Erhalt (frisch gegen ermüdet) jenseits der eigenen
 * Streuung unter dem früheren Median. Dieselbe Rechnung wie bei der
 * Ermüdungsresistenz — nur hier, unter `sportAnalysis`, und nur einmal.
 */
function decayRule(id: 'hyrox_run_decay' | 'combat_round_decay', source: DurabilitySource): InsightRule {
  return {
    id,
    version: RACE_SIM_VERSION,
    category: 'durability',
    severity: 'notice',
    cooldownDays: 28,
    requires: 'sportAnalysis',
    evaluate: (ctx) => {
      const series = durabilitySeries(durabilityPoints(ctx.results), source)
      if (series.verdict !== 'worsened') return []
      const hit: RuleHit = {
        subject: source,
        values: {
          latest: series.latest.value ?? 0,
          baseline: series.baselineMedian ?? 0,
          detectable: series.detectablePp ?? 0,
        },
        evidence: series.points.slice(-2).map((p) => ({ kind: 'result' as const, id: p.resultId, key: source, value: p.retentionPct, day: p.day })),
        whyNow: 'two_lower_beyond_noise',
        // Nur für die Reihenfolge der Hinweise: Festlegung von KYDON, keine Wahrscheinlichkeit, nicht anzeigen. 28 Tage: Wiederholsperre.
        confidence: series.points.length >= 8 ? 0.8 : 0.6,
        link: { kind: 'route', target: '/sportanalyse' },
      }
      return [hit]
    },
  }
}

/** Eine Station liegt in BEIDEN jüngsten Simulationen jenseits der Schwelle über ihrem Median. */
const hyroxStationSlower: InsightRule = {
  id: 'hyrox_station_slower',
  version: RACE_SIM_VERSION,
  category: 'performance',
  severity: 'info',
  cooldownDays: 28,
  requires: 'sportAnalysis',
  evaluate: (ctx) => {
    const b = hyroxBreakdown(ctx.results)
    if (!b?.ownLimiter) return []
    const row = b.stations.find((s) => s.station === b.ownLimiter)!
    // Ein Urteil gibt es nur mit zweiter Simulation.
    const second = b.confirmation!
    return [
      {
        subject: `${b.resultId}:${row.station}`,
        values: { station: row.station, delta: row.deltaPct ?? 0, detectable: row.detectablePct ?? 0 },
        evidence: [
          { kind: 'result', id: second.resultId, key: 'hyrox_simulation', value: second.stations[HYROX_STATIONS.indexOf(row.station)], day: second.day },
          { kind: 'result', id: b.resultId, key: 'hyrox_simulation', value: row.seconds, day: b.day },
        ],
        whyNow: 'station_beyond_own_noise',
        // Nur für die Reihenfolge der Hinweise: Festlegung von KYDON, keine Wahrscheinlichkeit, nicht anzeigen. 28 Tage: Wiederholsperre.
        confidence: b.priorSims >= 6 ? 0.8 : 0.6,
        link: { kind: 'route', target: '/sportanalyse' },
      },
    ]
  },
}

export const RACE_SIM_RULES: InsightRule[] = [decayRule('hyrox_run_decay', 'hyrox_simulation'), decayRule('combat_round_decay', 'combat_rounds'), hyroxStationSlower]
