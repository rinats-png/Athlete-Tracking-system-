/**
 * Beobachtungen gegen den Satzbeginn (R12.8): aus den gezählten
 * Wiederholungen (`Rep`) und, wo vorhanden, aus den Merkmalen von R12.6
 * (`RepFeatures`). Nur Messwert und Abweichung — kein Urteil.
 *
 * «Über dem Messfehler» heißt hier wie im Vertrag: |Δ| größer als die
 * Unsicherheit BEIDER Seiten (Referenz + Wiederholung), nicht im Quadrat
 * addiert — vorsichtig, lieber eine Abweichung zu wenig als eine erfundene
 * (Regel 7).
 *
 * REFERENZ «Satzbeginn»: die ersten zwei Wiederholungen mit Mindestqualität
 * (wie `velocityLossPercent`, das die ersten zwei nimmt). Ihre Unsicherheit
 * ist mindestens die halbe Spannweite der beiden — streuen schon die ersten
 * zwei, ist eine kleinere Abweichung später nicht belegbar.
 *
 * Rein.
 */
import type { Rep, CameraVelocityLoss } from '@/domain/repCounter'
import type { Observation, RepFeatures } from '@/domain/biomech/types'
import { MIN_OBSERVATION_QUALITY, UNCERTAIN_FACTOR } from './catalog'

/** Familie eines Merkmals für die Hinweise. «rom»: größerer Wert = größerer Bewegungsumfang. */
export type ObservationFamily = 'rom' | 'sideDiff'

/** Beobachtung einer Wiederholung mit Unsicherheit — Erweiterung des Vertragstyps, nur in der Engine. */
export interface RepObservation extends Observation {
  /** Unsicherheit der Abweichung: Referenz + Wiederholung (Einheit des Merkmals bzw. Prozentpunkte beim Tempo). */
  u: number
  /** Messqualität der Wiederholung (0–1); null = unbekannt. */
  quality: number | null
  /** Zählzeitpunkt der Wiederholung (s); null = unbekannt (Merkmale von R12.6). */
  at: number | null
  /** Über dem Messfehler, aber höchstens `UNCERTAIN_FACTOR` mal so groß. */
  uncertain: boolean
}

/** Seitenunterschied in einer Wiederholung (R − L). */
export interface SideObservation {
  featureId: string
  rep: number
  delta: number
  u: number
  beyondError: boolean
  uncertain: boolean
  quality: number
}

export interface SetStartReference {
  reps: number[]
  value: number
  u: number
}

/**
 * Rundung von `Rep.romDeg` auf ganze Einheiten: die Differenz zweier
 * gerundeter Werte ist bis zu 1 ungenau. Untergrenze der Unsicherheit.
 */
export const ROM_ROUNDING = 1

/** Messqualität einer Wiederholung: mittlere Sichtbarkeit der benötigten Punkte (Bewegungsmodell); null ohne Modell. */
export const repQuality = (r: Rep): number | null => r.assessment?.quality.visibility ?? null

const qualifies = (q: number | null): q is number => q != null && q >= MIN_OBSERVATION_QUALITY

/**
 * Unsicherheit des Bewegungsumfangs je Wiederholung: Umfang = Ausgangs-
 * stellung − Umkehrpunkt, zwei Einzelwerte des geglätteten Zählwinkels, je
 * höchstens so verrauscht wie der Rohwinkel → 2 × Rauschen
 * (`counterQuality().noiseDeg`), mindestens die Rundung. Eine Untergrenze:
 * Fehler der Posenerkennung selbst (Gelenkmitten, Perspektive) kommen hinzu.
 * Ohne bekanntes Rauschen: null — dann gibt es keine Beobachtung.
 */
export const romUncertainty = (noise: number | null): number | null => (noise == null || !Number.isFinite(noise) ? null : Math.max(ROM_ROUNDING, 2 * noise))

const round1 = (v: number) => Math.round(v * 10) / 10
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

function judged(delta: number, u: number) {
  const beyondError = Math.abs(delta) > u
  return { beyondError, uncertain: beyondError && Math.abs(delta) <= UNCERTAIN_FACTOR * u }
}

/** Umfang des Zählwinkels je Wiederholung gegen den Satzbeginn. */
export function observeRom(reps: readonly Rep[], noise: number | null): { reference: SetStartReference | null; uRep: number | null; obs: RepObservation[] } {
  const uRep = romUncertainty(noise)
  const ok = reps.filter((r) => qualifies(repQuality(r)))
  if (uRep == null || ok.length < 2) return { reference: null, uRep, obs: [] }
  const [a, b] = ok
  const reference: SetStartReference = { reps: [a.index, b.index], value: (a.romDeg + b.romDeg) / 2, u: Math.max(uRep, Math.abs(a.romDeg - b.romDeg) / 2) }
  const obs = ok.slice(2).map((r): RepObservation => {
    const delta = r.romDeg - reference.value
    const u = reference.u + uRep
    return { featureId: 'rep.rom', reference: 'setStart', delta: round1(delta), reps: [r.index], u: round1(u), quality: repQuality(r), at: r.endT, ...judged(delta, u) }
  })
  return { reference, uRep, obs }
}

/**
 * Tempo je Wiederholung gegen den Satzbeginn, in Prozent (− = langsamer),
 * mit dem Fehlerband des Bestands (`cameraVelocityLoss.bandPct`, Regel 7).
 * Bezug wie `velocityLossPercent`: die schnellere der ersten zwei
 * Wiederholungen mit belastbarer Zeit. Ohne Band keine Beobachtung.
 */
export function observeTempo(reps: readonly Rep[], loss: CameraVelocityLoss | null): { best: number | null; obs: RepObservation[] } {
  const timed = reps.filter((r) => r.timed)
  if (timed.length < 2) return { best: null, obs: [] }
  const best = Math.max(timed[0].speed, timed[1].speed)
  const band = loss?.bandPct
  if (!(best > 0) || band == null || !Number.isFinite(band)) return { best: best > 0 ? best : null, obs: [] }
  const obs = timed.slice(2).map((r): RepObservation => {
    const delta = ((r.speed - best) / best) * 100
    return { featureId: 'rep.speedChangePct', reference: 'setStart', delta: round1(delta), reps: [r.index], u: round1(band), quality: repQuality(r), at: r.endT, ...judged(delta, band) }
  })
  return { best, obs }
}

/**
 * Merkmale von R12.6 der Familie «rom» gegen den Satzbeginn, je Merkmal und
 * Seite. Unsicherheit aus dem Vertrag (`FeatureValue.u`).
 */
export function observeFeatures(repFeatures: readonly RepFeatures[], families: Readonly<Record<string, ObservationFamily>>): RepObservation[] {
  const series = new Map<string, { rep: number; value: number; u: number; quality: number; side?: 'L' | 'R'; id: string }[]>()
  for (const r of [...repFeatures].sort((x, y) => x.rep - y.rep)) {
    for (const f of r.features) {
      if (families[f.id] !== 'rom' || f.quality < MIN_OBSERVATION_QUALITY) continue
      const key = `${f.id}|${f.side ?? ''}`
      const list = series.get(key) ?? []
      list.push({ rep: r.rep, value: f.value, u: f.u, quality: f.quality, side: f.side, id: f.id })
      series.set(key, list)
    }
  }
  const out: RepObservation[] = []
  for (const list of series.values()) {
    if (list.length < 3) continue
    const [a, b] = list
    const ref = { value: (a.value + b.value) / 2, u: Math.max(mean([a.u, b.u]), Math.abs(a.value - b.value) / 2) }
    for (const x of list.slice(2)) {
      const delta = x.value - ref.value
      const u = ref.u + x.u
      out.push({ featureId: x.id, reference: 'setStart', delta: round1(delta), reps: [x.rep], ...(x.side ? { side: x.side } : {}), u: round1(u), quality: x.quality, at: null, ...judged(delta, u) })
    }
  }
  return out
}

/** Seitenunterschied je Wiederholung aus Merkmalen mit linker und rechter Seite. */
export function observeSides(repFeatures: readonly RepFeatures[]): SideObservation[] {
  const out: SideObservation[] = []
  for (const r of [...repFeatures].sort((x, y) => x.rep - y.rep)) {
    const ids = new Set(r.features.filter((f) => f.side).map((f) => f.id))
    for (const id of [...ids].sort()) {
      const L = r.features.find((f) => f.id === id && f.side === 'L')
      const R = r.features.find((f) => f.id === id && f.side === 'R')
      if (!L || !R || L.unit !== R.unit) continue
      const quality = Math.min(L.quality, R.quality)
      if (quality < MIN_OBSERVATION_QUALITY) continue
      const delta = R.value - L.value
      const u = L.u + R.u
      out.push({ featureId: id, rep: r.rep, delta: round1(delta), u: round1(u), quality, ...judged(delta, u) })
    }
  }
  return out
}
