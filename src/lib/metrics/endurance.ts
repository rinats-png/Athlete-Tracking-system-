/**
 * Ausdauermetriken.
 *
 * Die Schätzformeln sind Feldtest-Formeln: sie ersetzen keine Spiroergometrie,
 * sind aber für die Verlaufsbeobachtung eines Athleten gut geeignet, weil der
 * systematische Fehler über die Zeit konstant bleibt.
 */

/**
 * VO2max aus dem Cooper-Test (12 min).
 * Cooper (1968), JAMA 203(3):201–204, PMID 5694044:
 *   VO2max = (d − 504,9) / 44,73, d in Metern.
 *
 * Die Gerade schneidet die Null bei 504,9 m. Darunter (und genau dort)
 * liefert sie null oder negative Werte — physiologisch unmöglich und
 * ausserhalb dessen, woran die Gleichung aufgestellt wurde (Männer der
 * US-Luftwaffe, die in 12 Minuten weit über einen Kilometer liefen). Dann
 * gibt es keinen Wert statt einer sinnlosen Zahl.
 */
export function vo2maxFromCooper(distanceMeters: number): number | null {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return null
  const vo2 = (distanceMeters - 504.9) / 44.73
  return vo2 > 0 ? vo2 : null
}

/**
 * Laufgeschwindigkeit der erreichten Stufe im 20-m-Shuttle-Run, in km/h.
 *
 * Léger et al. (1988), J Sports Sci 6(2):93–101, PMID 3184250,
 * DOI 10.1080/02640418808729800: Start bei 8,5 km/h, +0,5 km/h je
 * Minutenstufe, «speed = 8 + 0,5 · stage no.». Stufe 1 = 8,5 km/h.
 *
 * Bis R11 stand hier 8 + 0,5 · (Stufe − 1) — jede Stufe um 0,5 km/h zu
 * langsam, die VO2max dadurch systematisch zu niedrig.
 *
 * Halbe Stufen (Eingabeschritt 0,5) werden linear dazwischen gelesen; das
 * ist eine Festlegung dieser App, die Quelle rechnet mit ganzen Stufen.
 */
export function beepTestSpeedKmh(level: number): number {
  return 8 + 0.5 * level
}

/** Altersbereich der Kinder- und Jugendstichprobe bei Léger et al. (1988). */
export const LEGER_MIN_AGE = 8
/** Ab diesem Alter gilt die Gleichung mit konstant 18 Jahren (Erwachsene). */
export const LEGER_ADULT_AGE = 18

/**
 * VO2max aus dem 20-m-Shuttle-Run.
 * Léger et al. (1988):
 *   VO2max = 31,025 + 3,238·v − 3,248·A + 0,1536·v·A
 * mit v = Geschwindigkeit der letzten angesagten Stufe in km/h und A = Alter
 * in Jahren. Aufgestellt an 188 Kindern und Jugendlichen (8–19 Jahre,
 * r = 0,71); für Erwachsene (18–50 Jahre, r = 0,90) gilt dieselbe Gleichung
 * MIT DEM ALTER KONSTANT BEI 18.
 *
 * Bis R11 wurde das echte Alter eines Erwachsenen eingesetzt (und ohne Alter
 * 30 angenommen). Der Altersterm −3,248·A + 0,1536·v·A ist aber nur für die
 * Jugendstichprobe bestimmt: bei 30 Jahren und Stufe 10 kamen rund
 * 32 statt 51 ml/kg/min heraus.
 *
 * Ohne Alter oder unter 8 Jahren gibt es keinen Wert: die Gleichung braucht
 * das Alter bei Kindern, und eine Annahme wäre eine erfundene Zahl.
 */
export function vo2maxFromBeepTest(level: number, ageYears: number | null | undefined): number | null {
  if (!Number.isFinite(level) || level < 1) return null
  if (ageYears == null || !Number.isFinite(ageYears) || ageYears < LEGER_MIN_AGE) return null
  const v = beepTestSpeedKmh(level)
  const a = Math.min(ageYears, LEGER_ADULT_AGE)
  return 31.025 + 3.238 * v - 3.248 * a + 0.1536 * v * a
}

/** Pace in Sekunden je 500 m — die übliche Anzeige auf dem Ruderergometer. */
export function pacePer500m(durationSeconds: number, distanceMeters: number): number | null {
  if (durationSeconds <= 0 || distanceMeters <= 0) return null
  return durationSeconds / (distanceMeters / 500)
}

/** Pace in Sekunden je Kilometer. */
export function pacePerKm(durationSeconds: number, distanceMeters: number): number | null {
  if (durationSeconds <= 0 || distanceMeters <= 0) return null
  return durationSeconds / (distanceMeters / 1000)
}

/**
 * Mittlere Leistung am Ruderergometer.
 * Concept2: P = 2.80 / pace³, mit pace in Sekunden je Meter.
 */
export function rowingWatts(durationSeconds: number, distanceMeters: number): number | null {
  if (durationSeconds <= 0 || distanceMeters <= 0) return null
  const secondsPerMeter = durationSeconds / distanceMeters
  return 2.8 / Math.pow(secondsPerMeter, 3)
}

export interface LactateStage {
  powerWatts?: number | null
  speedKmh?: number | null
  heartRate?: number | null
  lactateMmolL?: number | null
}

/**
 * Leistung an einer festen Laktatschwelle (Standard 4 mmol/l, "anaerobe
 * Schwelle" nach Mader). Zwischen den beiden Stufen, die die Schwelle
 * einschliessen, wird linear interpoliert.
 *
 * Bewusst das einfache Schwellenmodell: Verfahren wie Dmax oder die
 * individuelle anaerobe Schwelle brauchen mehr Stufen und eine Kurvenanpassung
 * und kommen erst, wenn genügend echte Testdaten vorliegen.
 *
 * Gelesen wird die Laktat-Leistungs-Kurve in Stufenfolge (nach steigender
 * Belastung geordnet): massgeblich ist der ERSTE Anstieg über die Schwelle.
 * Bis R12.15 wurde nach Laktat sortiert; ein erhöhter Anfangswert (etwa nach
 * dem Einfahren) oder ein Ausreisser verschob dann die Schwelle auf eine
 * frühere Stufe (V6, docs/r11/sportwissenschaft.md). Keine Extrapolation:
 * wird die Schwelle nicht überschritten, gibt es keinen Wert.
 */
export function powerAtLactateThreshold(
  stages: LactateStage[],
  thresholdMmolL = 4,
  key: 'powerWatts' | 'speedKmh' | 'heartRate' = 'powerWatts',
): number | null {
  const usable = stages
    .filter((s) => s.lactateMmolL != null && s[key] != null)
    .sort((a, b) => (a[key] as number) - (b[key] as number))

  if (usable.length < 2) return null

  for (let i = 0; i < usable.length; i++) {
    const lac = usable[i].lactateMmolL as number
    if (lac === thresholdMmolL) return usable[i][key] as number
    const next = usable[i + 1]
    if (!next || lac > thresholdMmolL) continue
    const nextLac = next.lactateMmolL as number
    if (nextLac < thresholdMmolL) continue
    const ratio = (thresholdMmolL - lac) / (nextLac - lac)
    return (usable[i][key] as number) + ratio * ((next[key] as number) - (usable[i][key] as number))
  }
  return null
}

/**
 * Trainingszonen aus der Schwellenherzfrequenz — die Ableitung, die im
 * Trainer-Report als Handlungsempfehlung ausgegeben wird.
 * Fünf-Zonen-Modell relativ zur anaeroben Schwellen-HF.
 */
export const TRAINING_ZONES = [
  { key: 'recovery', lower: 0.0, upper: 0.81 },
  { key: 'endurance', lower: 0.81, upper: 0.89 },
  { key: 'tempo', lower: 0.89, upper: 0.96 },
  { key: 'threshold', lower: 0.96, upper: 1.02 },
  { key: 'vo2max', lower: 1.02, upper: 1.2 },
] as const

export function trainingZonesFromThresholdHr(thresholdHr: number) {
  return TRAINING_ZONES.map((zone) => ({
    key: zone.key,
    lowerBpm: Math.round(thresholdHr * zone.lower),
    upperBpm: Math.round(thresholdHr * zone.upper),
  }))
}
