/**
 * Dezimalzeichen in Tabellen erkennen: «1,234.5», «1.234,5» und das mehrdeutige «1,234».
 * Gemeinsam für den Import von Aktivitäten (`activityImport.ts`) und von Testwerten (`lib/csvImport.ts`).
 */
export type DecimalMark = ',' | '.'

/** «5,125» oder «1.500»: kann Dezimalzahl oder Tausendertrennung sein. Eine führende Null ist nie ein Tausender. */
export const GROUPED = /^-?[1-9]\d{0,2}[.,]\d{3}$/

/** Was ein einzelner Wert über das Dezimalzeichen verrät. */
export function markOf(text: string): DecimalMark | null {
  const comma = text.lastIndexOf(',')
  const dot = text.lastIndexOf('.')
  if (comma >= 0 && dot >= 0) return comma > dot ? ',' : '.'
  const mark: DecimalMark | null = comma >= 0 ? ',' : dot >= 0 ? '.' : null
  if (mark == null || GROUPED.test(text)) return null
  // «1.234.567»: das wiederholte Zeichen trennt Tausender.
  if (text.indexOf(mark) !== text.lastIndexOf(mark)) return mark === ',' ? '.' : ','
  return mark
}

/** Schweizer Schreibweise: Apostroph trennt Tausender in Dreiergruppen, «5'30» gehört nicht dazu. */
const SWISS = /^[-+]?\d{1,3}(?:['’]\d{3})+(?:[.,]\d+)?$/

/** Zelle ohne Leerraum, mit einfachem Minus und ohne Tausender-Apostrophe. */
const cellText = (raw: string) => {
  const text = raw.replace(/\s/g, '').replace(/^−/, '-')
  return SWISS.test(text) ? text.replace(/['’]/g, '') : text
}

/**
 * Eine Zahl aus einer Tabellenzelle; `null`, wenn die Zelle keine ist («k. A.», «10:30», «48 kg»).
 *
 * Verrät der Wert das Dezimalzeichen nicht selbst, gilt `decimal` (aus der Datei, {@link decimalOfCells}).
 * Fehlt auch das, ist das vorhandene Zeichen das Dezimalzeichen.
 */
export function readCell(raw: string, decimal: DecimalMark | null = null): number | null {
  const text = cellText(raw)
  if (text === '') return null
  const mark = markOf(text) ?? decimal ?? (text.includes(',') ? ',' : '.')
  const other = mark === ',' ? '.' : ','
  const [whole, fraction = '', ...rest] = text.split(mark)
  // Tausender stehen vor dem Dezimalzeichen und in Dreiergruppen; alles andere ist keine Zahl.
  if (rest.length > 0 || fraction.includes(other)) return null
  const groups = whole.split(other)
  if (groups.length > 1 && !(/^[-+]?\d{1,3}$/.test(groups[0]) && groups.slice(1).every((g) => /^\d{3}$/.test(g)))) return null
  const joined = groups.join('')
  const value = Number(text.includes(mark) ? `${joined}.${fraction}` : joined)
  return Number.isFinite(value) ? value : null
}

/**
 * Das Dezimalzeichen einer Tabelle aus ihren Zahlenzellen.
 *
 * Widersprechen sich die Zellen oder verrät es keine, entscheidet das Trennzeichen der Spalten:
 * In einer mit Komma getrennten Datei ist das Komma in «1,234» ein Tausenderzeichen. Bei Semikolon
 * und Tabulator bleibt es offen (`null`), dann gilt je Zelle das vorhandene Zeichen.
 */
export function decimalOfCells(cells: string[], delimiter: string): DecimalMark | null {
  const marks = new Set(cells.filter((c) => readCell(c) != null).map((c) => markOf(cellText(c))).filter((m) => m != null))
  if (marks.size === 1) return [...marks][0]
  return delimiter === ',' ? '.' : null
}
