import { stripGuards } from '@/lib/export/csv'
import { parseVariants } from '@/domain/testVariantEntry'
import { resultValueAllowed } from '@/domain/derivedLimits'
import { isPastDay } from '@/domain/inputValidation'
import { decimalOfCells, readCell } from '@/domain/numberText'
import { TEST_CATALOG, getTest, hasFormerDefinition, isFormerMeasure, testOf } from '@/data/testCatalog'
import { MEASUREMENT_METHODS } from '@/data/protocolV1'

/**
 * Werte aus einer Tabelle übernehmen.
 *
 * WARUM DAS WICHTIGER IST, ALS ES AUSSIEHT: jeder Trainer, den diese App
 * gewinnen will, hat schon eine Tabelle mit Jahren an Messwerten. Solange er
 * die nicht mitbringen kann, ist der Wechsel «alles neu anfangen» — und dann
 * wechselt er nicht. Der Import senkt diese Hürde auf «einmal hochladen».
 *
 * WAS HIER NICHT PASSIERT: nichts wird geraten. Die Datei wird gelesen, die
 * Spalten werden VORGESCHLAGEN, und übernommen wird erst, was der Mensch
 * bestätigt hat. Eine falsch zugeordnete Spalte erzeugt sonst eine Historie,
 * die aussieht wie Daten und keine ist — und das fällt erst Monate später
 * auf, wenn niemand mehr weiss, woher die Zahlen kamen.
 *
 * Der Parser ist bewusst klein und ohne Bibliothek: Trennzeichen erkennen,
 * Anführungszeichen beachten, Zahlen in deutscher wie englischer Schreibweise
 * lesen. Mehr braucht eine Exporttabelle aus Excel nicht.
 */

export interface CsvTable {
  headers: string[]
  rows: string[][]
  /** Das erkannte Trennzeichen — wird angezeigt, damit ein Fehler auffällt. */
  delimiter: string
}

/** Erkennt das Trennzeichen an der Kopfzeile: Semikolon, Komma oder Tabulator. */
function detectDelimiter(firstLine: string): string {
  const counts = [';', ',', '\t'].map((d) => ({ d, n: firstLine.split(d).length - 1 }))
  const best = counts.sort((a, b) => b.n - a.n)[0]
  return best.n > 0 ? best.d : ';'
}

/**
 * Die Datei in Zeilen und Felder zerlegen, mit Beachtung von "…" und doppelten "".
 *
 * Zeilen werden erst HIER getrennt, nicht vorher: eine Notiz mit Zeilenumbruch
 * steht in Anführungszeichen und gehört zu einem Feld. Wer zuerst nach Zeilen
 * trennt, verliert jeden Wert dahinter. Ein Anführungszeichen mitten im Feld
 * (5" Hantel) oder ohne Gegenstück ist gewöhnlicher Text.
 */
function splitRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const endRow = () => {
    row.push(field.trim())
    if (row.some((f) => f !== '')) rows.push(row)
    row = []
    field = ''
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"' && field.trim() === '' && closes(text, i + 1)) quoted = true
    else if (c === delimiter) {
      row.push(field.trim())
      field = ''
    } else if (c === '\n') endRow()
    else if (c === '\r' && text[i + 1] === '\n') continue
    else field += c
  }
  endRow()
  return rows
}

/** Gibt es ab hier ein schliessendes Anführungszeichen (kein verdoppeltes)? */
function closes(text: string, from: number): boolean {
  for (let i = text.indexOf('"', from); i >= 0; i = text.indexOf('"', i + 2)) {
    if (text[i + 1] !== '"') return true
  }
  return false
}

export function parseCsv(text: string): CsvTable | null {
  // Byte-Order-Mark: Excel schreibt ihn, und ohne dieses Entfernen hiesse die
  // erste Spalte «\uFEFFDatum» und würde nie zugeordnet.
  const clean = text.replace(/^\uFEFF/, '')
  const delimiter = detectDelimiter(clean.split(/\r?\n/).find((l) => l.trim() !== '') ?? '')
  const [headers, ...rows] = splitRows(clean, delimiter)
  if (!headers || headers.length < 2 || rows.length === 0) return null
  return { headers, rows, delimiter }
}

/** Eine Zahl aus einer Tabellenzelle, deutsch oder englisch geschrieben (`domain/numberText.ts`). */
export { readCell as parseNumber }

/**
 * Ein Datum aus einer Tabellenzelle. Akzeptiert ISO und die im DACH-Raum
 * übliche Schreibweise mit Punkten; alles andere wird abgelehnt statt geraten.
 */
export function parseDay(raw: string): string | null {
  const text = raw.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  if (iso) return realDay(`${iso[1]}-${iso[2]}-${iso[3]}`)
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text)
  if (dotted) {
    const [, d, m, y] = dotted
    return realDay(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`)
  }
  return null
}

/** Den 30. Februar gibt es nicht; `Date` machte daraus still den 2. März. */
function realDay(day: string): string | null {
  const time = Date.parse(`${day}T12:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day ? day : null
}

export type ColumnRole =
  | { kind: 'ignore' }
  | { kind: 'date' }
  | { kind: 'test'; slug: string }
  /** Langformat (eigener Export): je Zeile der Test in dieser, der Wert in jener Spalte. */
  | { kind: 'testColumn' }
  | { kind: 'value' }
  | { kind: 'note' }

/**
 * Vorschlag, welche Spalte was ist.
 *
 * Nur ein Vorschlag: der Mensch bestätigt. Erkannt wird über den Namen des
 * Tests und seine Kurzform in beiden Sprachen, sonst über den Slug.
 */
export function suggestRoles(headers: string[]): ColumnRole[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9]/g, '')
  const byName = new Map<string, string>()
  for (const test of TEST_CATALOG) {
    for (const label of [test.slug, test.name.de, test.name.en, test.shortName.de, test.shortName.en]) {
      const key = norm(label)
      if (key && !byName.has(key)) byName.set(key, test.slug)
    }
  }

  // Der eigene Export führt einen Messwert je Zeile statt einer Spalte je Test.
  const long = ['testslug', 'primaryvalue'].every((k) => headers.some((h) => norm(h) === k))
  let dateTaken = false
  let noteTaken = false
  return headers.map((header) => {
    const key = norm(header)
    if (!dateTaken && /^(datum|date|tag|day|messdatum|performedon|performedat)$/.test(key)) {
      dateTaken = true
      return { kind: 'date' as const }
    }
    if (long && key === 'testslug') return { kind: 'testColumn' as const }
    if (long && key === 'primaryvalue') return { kind: 'value' as const }
    if (!noteTaken && /^(notes?|notiz(en)?|bemerkung(en)?)$/.test(key)) {
      noteTaken = true
      return { kind: 'note' as const }
    }
    const slug = byName.get(key)
    return slug ? { kind: 'test' as const, slug } : { kind: 'ignore' as const }
  })
}

export interface ImportRow {
  /** Zeilennummer in der Datei, 1-basiert ohne Kopfzeile — für die Meldung. */
  line: number
  day: string
  testSlug: string
  value: number
  /** Die Notiz aus der Datei; fehlt, wenn keine dasteht. */
  note?: string
  /** Nur Langformat: das Messverfahren, wie die Datei es nennt. */
  method?: string
  /** Nur Langformat: die frühere Kennzahl, wenn die Datei nach ihr erfasst ist (`isFormerMeasure`). */
  metric?: string
  /** Nur Langformat: die Kennzahl, wie die Datei sie nennt. */
  stated?: string
  /** Nur Langformat: die Messvarianten (`measurement_variant`). */
  variants?: Record<string, number>
}

export interface CsvPreview {
  rows: ImportRow[]
  /** Zeilen, die nicht übernommen werden, mit Grund. */
  skipped: { line: number; reason: 'no_date' | 'no_value' | 'unknown_test' }[]
  /** Lesbare Werte, die das Formular auch nicht annähme: Wert ausserhalb der Grenzen, Tag in der Zukunft. */
  outside: ImportRow[]
  /** Test mit neu bestimmter Kennzahl, und die Datei sagt nicht, welche gemeint ist: nichts wird geraten. */
  unclear: ImportRow[]
}

/**
 * Was aus der Tabelle würde, wenn man sie übernimmt.
 *
 * Die Vorschau ist der eigentliche Schutz: sie zeigt vor dem Schreiben, wie
 * viele Werte ankommen und was liegen bleibt. Ohne sie ist ein Import ein
 * Sprung ins Dunkle mit den eigenen Daten als Einsatz.
 */
export function previewImport(table: CsvTable, roles: ColumnRole[]): CsvPreview {
  const dateIndex = roles.findIndex((r) => r.kind === 'date')
  const column = (kind: ColumnRole['kind']) => roles.findIndex((r) => r.kind === kind)
  const slugIndex = column('testColumn')
  const valueIndex = column('value')
  const noteIndex = column('note')
  const long = slugIndex >= 0 && valueIndex >= 0
  const header = (name: string) => table.headers.indexOf(name)
  const rows: ImportRow[] = []
  const skipped: CsvPreview['skipped'] = []
  const outside: ImportRow[] = []
  const unclear: ImportRow[] = []
  const numeric = roles.flatMap((r, i) => (r.kind === 'test' || r.kind === 'value' ? [i] : []))
  const decimal = decimalOfCells(table.rows.flatMap((cells) => numeric.map((i) => cells[i] ?? '')), table.delimiter)
  const take = (row: ImportRow) => {
    // Ein alter Wert bleibt in seiner früheren Einheit und gilt in deren Grenzen.
    const test = testOf(row.testSlug, row.metric ? { [row.metric]: row.value } : null)
    // Alte Punktwerte und neue Kennzahl überschneiden sich im Zahlenbereich.
    if (hasFormerDefinition(row.testSlug) && !row.metric && row.stated !== getTest(row.testSlug)?.primaryMetric) {
      unclear.push(row)
      return
    }
    const ok = test != null && isPastDay(row.day) && resultValueAllowed(test, row.value)
    ;(ok ? rows : outside).push(row)
  }

  table.rows.forEach((cells, i) => {
    const line = i + 1
    const day = dateIndex >= 0 ? parseDay(cells[dateIndex] ?? '') : null
    if (!day) {
      skipped.push({ line, reason: 'no_date' })
      return
    }
    let taken = 0
    const note = noteIndex >= 0 ? stripGuards(cells[noteIndex] ?? '') : ''
    const extra = note ? { note } : {}
    if (long) {
      const testSlug = (cells[slugIndex] ?? '').trim()
      const value = readCell(cells[valueIndex] ?? '', decimal)
      if (!getTest(testSlug)) skipped.push({ line, reason: 'unknown_test' })
      else if (value != null) {
        const method = cells[header('measurement_method')] ?? ''
        const known = (MEASUREMENT_METHODS as readonly string[]).includes(method)
        const variants = parseVariants(testSlug, cells[header('measurement_variant')] ?? '')
        const metric = cells[header('primary_metric')] ?? ''
        const former = isFormerMeasure(testSlug, { [metric]: value })
        take({ line, day, testSlug, value, ...extra, ...(former ? { metric } : { stated: metric }), ...(known ? { method } : {}), ...(Object.keys(variants).length ? { variants } : {}) })
        taken++
      }
    }
    roles.forEach((role, column) => {
      if (role.kind !== 'test') return
      if (!getTest(role.slug)) {
        skipped.push({ line, reason: 'unknown_test' })
        return
      }
      const value = readCell(cells[column] ?? '', decimal)
      if (value == null) return
      take({ line, day, testSlug: role.slug, value, ...extra })
      taken++
    })
    if (taken === 0 && !skipped.some((s) => s.line === line)) {
      skipped.push({ line, reason: 'no_value' })
    }
  })

  return { rows, skipped, outside, unclear }
}
