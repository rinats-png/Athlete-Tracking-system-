import type { StoredDiaryEntry, StoredDiarySession } from '@/lib/store/localStore'

/**
 * Das Tagebuch rechnen — Schicht S1 aus docs/ausbau.md.
 *
 * Alles hier ist BESCHREIBUNG, nichts ist Bewertung. Es gibt keine Ampel,
 * keine Schwelle, keine Empfehlung (§81). Die Zahlen sagen, was war; was
 * daraus folgt, sagt ein Mensch.
 *
 * Die Formeln stammen aus dem Coaching-System v4.0.0 und sind gegen dessen
 * Testbericht geprüft (Soll-Werte in tests/diary.spec.ts):
 *
 *   Session-Last   Dauer (min) × Session-RPE      Foster et al. 2001 (sRPE)
 *   Tageslast      Summe der Session-Lasten
 *   Wochenlast     Summe über sieben Tage
 *   Belastungs-    7-Tage-Mittel / 28-Tage-Mittel  «acute:chronic», hier NUR
 *   verhältnis                                      als beschreibender Quotient
 *
 * Die Einheit der Last ist dimensionslos («AU»). Sie ist nur innerhalb
 * EINER Person vergleichbar — ein RPE von 7 heisst bei zwei Menschen nicht
 * dasselbe. Deshalb gibt es hier keinen Vergleich zwischen Athleten.
 */

/**
 * Session-Last nach Foster: Dauer in Minuten mal Session-RPE (1–10).
 *
 * RPE «nicht erfasst» (`rpe: null`, ab Version 48, etwa eine vergessene
 * Einheit): keine Last — 0 hier heisst «nicht zählbar», nicht «leicht». Die
 * Anzeige nennt solche Einheiten ausdrücklich (`isRpeMissing`).
 */
export function sessionLoad(session: Pick<StoredDiarySession, 'durationMin' | 'rpe'>): number {
  return session.rpe == null ? 0 : session.durationMin * session.rpe
}

/** Ob die Anstrengung dieser Einheit nicht erfasst ist (dann keine Last). */
export function isRpeMissing(session: Pick<StoredDiarySession, 'rpe'>): boolean {
  return session.rpe == null
}

/** Last eines Tages: Summe aller Einheiten. Ohne Einheit: 0 — das ist eine echte Null. */
export function dayLoad(entry: Pick<StoredDiaryEntry, 'sessions'>): number {
  return entry.sessions.reduce((sum, s) => sum + sessionLoad(s), 0)
}

/**
 * Der KALENDERTAG eines Zeitpunkts in Ortszeit — «heute» aus Sicht des
 * Menschen, der vor dem Gerät steht.
 *
 * Gebraucht überall, wo aus der Uhr ein Tag wird, an den etwas gebucht wird
 * (Tagebuch, Trainingslog, Plantermin, Wochenleiste). `toDay` liefert den
 * UTC-Tag; der weicht in Berlin zwischen Mitternacht und 1 Uhr (Sommerzeit
 * 2 Uhr) um einen Tag ab, in New York ab 19/20 Uhr, in Tokio bis 9 Uhr
 * morgens — eine Einheit am Abend in New York stand sonst am nächsten Tag,
 * ein Lauf aus dem Uhrenimport (Ortszeit) aber am richtigen (R11.5).
 *
 * `timeZone` (IANA, etwa `Europe/Berlin`) nur für Prüffälle und Importe mit
 * fremder Zone; ohne Angabe gilt die Zeitzone des Geräts. Tagesarithmetik
 * auf «JJJJ-MM-TT» bleibt in UTC (`toDay`, `shiftDay`): dort ist sie
 * eindeutig und kennt keine Zeitumstellung.
 */
const zoneFormats = new Map<string, Intl.DateTimeFormat>()
export function localDay(at: Date = new Date(), timeZone?: string): string {
  if (timeZone) {
    let format = zoneFormats.get(timeZone)
    if (!format) zoneFormats.set(timeZone, (format = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })))
    const parts = format.formatToParts(at)
    const part = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
    return `${part('year')}-${part('month')}-${part('day')}`
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
}

/** YYYY-MM-DD eines Zeitpunkts, in UTC — für Tagesarithmetik; «heute» kommt aus {@link localDay}. */
export function toDay(at: Date): string {
  return at.toISOString().slice(0, 10)
}

/** Tagesarithmetik auf «JJJJ-MM-TT» (UTC, ohne Zeitumstellung): `shiftDay(localDay(), -7)` = vor einer Woche. */
export function shiftDay(day: string, deltaDays: number): string {

  return toDay(new Date(Date.parse(`${day}T00:00:00Z`) + deltaDays * 86_400_000))
}

/** Eintrag eines Tages, oder null. */
export function entryOn(entries: StoredDiaryEntry[], day: string): StoredDiaryEntry | null {
  return entries.find((e) => e.day === day) ?? null
}

/**
 * Die Einträge eines Fensters, als Liste je Tag — MIT Lücken als null.
 *
 * Die Lücke steht in der Liste, weil sie im Diagramm stehen muss. Eine
 * Liste nur der vorhandenen Tage machte aus einer Woche ohne Eintrag eine
 * ruhige Kurve (§89: leer ist nicht null).
 */
export function window(
  entries: StoredDiaryEntry[],
  endDay: string,
  days: number,
): { day: string; entry: StoredDiaryEntry | null }[] {
  const byDay = new Map(entries.map((e) => [e.day, e]))
  const out: { day: string; entry: StoredDiaryEntry | null }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const day = shiftDay(endDay, -i)
    out.push({ day, entry: byDay.get(day) ?? null })
  }
  return out
}

type NumericField = 'weightKg' | 'sleepHours' | 'energy' | 'stress' | 'soreness' | 'steps' | 'sleepQuality' | 'adherence'

/**
 * Mittelwert eines Feldes über die letzten `days` Tage — NUR über Tage, an
 * denen es erfasst wurde. Ein fehlender Tag zieht den Mittelwert nicht nach
 * unten; er fehlt. `n` sagt, auf wie vielen Tagen der Wert steht.
 */
export function rollingMean(
  entries: StoredDiaryEntry[],
  field: NumericField,
  endDay: string,
  days = 7,
): { mean: number | null; n: number } {
  const values = window(entries, endDay, days)
    .map(({ entry }) => entry?.[field] ?? null)
    .filter((v): v is number => v != null)
  if (values.length === 0) return { mean: null, n: 0 }
  return { mean: values.reduce((a, b) => a + b, 0) / values.length, n: values.length }
}

/** Summe der Tageslasten über die letzten `days` Tage. */
export function loadSum(entries: StoredDiaryEntry[], endDay: string, days = 7): number {
  return window(entries, endDay, days).reduce((sum, { entry }) => sum + (entry ? dayLoad(entry) : 0), 0)
}

/**
 * Tageslast, soweit bekannt. Ein Eintrag ohne Einheit ist ein Ruhetag (0).
 * Kein Eintrag oder eine Einheit ohne RPE heisst unbekannt, nicht 0.
 */
export function knownDayLoad(entry: StoredDiaryEntry | null | undefined): number | null {
  return !entry || entry.sessions.some(isRpeMissing) ? null : dayLoad(entry)
}

/** Mittel der bekannten Tageslasten der letzten `days` Tage, mit der Zahl dieser Tage. */
export function knownLoad(entries: StoredDiaryEntry[], endDay: string, days: number): { mean: number | null; n: number } {
  const loads = window(entries, endDay, days)
    .map((w) => knownDayLoad(w.entry))
    .filter((v): v is number => v != null)
  return { mean: loads.length ? loads.reduce((a, b) => a + b, 0) / loads.length : null, n: loads.length }
}

/** So viele bekannte Tage braucht eine Woche, damit sie für die Woche steht (wie bei der Monotonie). */
export const WEEK_MIN_KNOWN = 5

/** Wochenlast aus den bekannten Tagen, auf sieben Tage gerechnet; null mit weniger als fünf. */
export function weekLoad(entries: StoredDiaryEntry[], endDay: string): number | null {
  const { mean, n } = knownLoad(entries, endDay, 7)
  return n >= WEEK_MIN_KNOWN ? mean! * 7 : null
}

/**
 * Belastungsverhältnis: 7-Tage-Mittel zu 28-Tage-Mittel der Tageslast.
 *
 * Bewusst nur als Zahl, ohne «Korridor». Die Literatur zum acute:chronic
 * workload ratio ist umstritten; als Vorhersage von Verletzungen taugt er
 * nicht. Als Beschreibung — «diese Woche war das 1,4-fache deiner letzten
 * vier» — ist er ehrlich und nützlich. Gemittelt wird nur über bekannte Tage
 * (`knownDayLoad`). Ohne Wert bleibt die Zahl, solange das Tagebuch keine vier
 * Wochen zurückreicht, weniger als 14 der 28 Tage bekannt sind, eine der vier
 * Wochen ganz unbekannt ist oder von den letzten sieben weniger als fünf
 * bekannt sind.
 */
export const CHRONIC_DAYS = 28
export const ACUTE_DAYS = 7
export function acuteChronic(entries: StoredDiaryEntry[], endDay: string): number | null {
  for (let week = 0; week < CHRONIC_DAYS / ACUTE_DAYS; week++) {
    if (knownLoad(entries, shiftDay(endDay, -week * ACUTE_DAYS), ACUTE_DAYS).n === 0) return null
  }
  // Das Fenster muss ganz abgedeckt sein: Tage vor dem ersten Eintrag sind unbekannt, nicht Ruhe.
  const covered = shiftDay(endDay, -(CHRONIC_DAYS - 1))
  if (!entries.some((e) => e.day <= covered)) return null
  const chronic = knownLoad(entries, endDay, CHRONIC_DAYS)
  const acute = knownLoad(entries, endDay, ACUTE_DAYS)
  if (chronic.n < CHRONIC_DAYS * 0.5 || acute.n < WEEK_MIN_KNOWN || !chronic.mean) return null
  return acute.mean! / chronic.mean
}

/**
 * Gewichtstrend: Mittel der letzten sieben Tage gegen das Mittel der sieben
 * davor, in kg. Tagesgewichte schwanken um ein bis zwei Kilo durch Wasser
 * und Glykogen — deshalb Mittel gegen Mittel, nie Tag gegen Tag. Null,
 * solange nicht in beiden Fenstern mindestens drei Wägungen liegen.
 */
export const TREND_MIN_POINTS = 3
export function weightTrend(entries: StoredDiaryEntry[], endDay: string): number | null {
  const recent = rollingMean(entries, 'weightKg', endDay, 7)
  const before = rollingMean(entries, 'weightKg', shiftDay(endDay, -7), 7)
  if (recent.n < TREND_MIN_POINTS || before.n < TREND_MIN_POINTS) return null
  if (recent.mean == null || before.mean == null) return null
  return recent.mean - before.mean
}

/**
 * Vollständigkeit: Anteil der Tage im Fenster mit einem Eintrag, der den
 * Kern trägt (Gewicht ODER Schlaf ODER eine Einheit). Ein Tag mit nur einer
 * Notiz zählt nicht als erfasst — sonst wäre die Zahl leicht zu schönen.
 */
export function completeness(entries: StoredDiaryEntry[], endDay: string, days = 14): number {
  const list = window(entries, endDay, days)
  const filled = list.filter(({ entry }) => entry != null && hasCore(entry)).length
  return filled / days
}

export function hasCore(entry: StoredDiaryEntry): boolean {
  return entry.weightKg != null || entry.sleepHours != null || entry.energy != null || entry.sessions.length > 0
}

/** Ob ein Eintrag überhaupt etwas trägt — leere Einträge werden nicht gespeichert. */
export function isEmptyEntry(entry: StoredDiaryEntry): boolean {
  return (
    entry.weightKg == null &&
    entry.sleepHours == null &&
    entry.sleepQuality == null &&
    entry.energy == null &&
    entry.stress == null &&
    entry.soreness == null &&
    entry.steps == null &&
    entry.adherence == null &&
    entry.sessions.length === 0 &&
    entry.note.trim() === ''
  )
}
