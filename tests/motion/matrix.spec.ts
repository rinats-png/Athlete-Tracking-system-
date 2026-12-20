import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { CAMERA_EXERCISES } from '../../src/data/cameraExercises'
import { alsJson, alsMarkdown, alsVergleich, BEKANNTE_GRENZEN, bewegungen, R11_FEHLZAEHLUNG, verwechslungsmatrix, type Matrix, type MatrixDaten } from './matrix'

/**
 * Verwechslungsmatrix (R12.3).
 *
 * Ohne Umgebungsvariable: kleiner Lauf (wenige Aufnahmen) — prüft Aufbau,
 * Kennzeichnung der Herkunft und Wiederholbarkeit des Prüfstands. KEINE
 * Erwartungen an die Zählgenauigkeit: die Matrix ist ein Bericht, die
 * Abnahmegrenzen setzt der Koordinator nach der Integration (R12.2).
 *
 * Mit `MOTION_MATRIX=1`: voller Lauf, schreibt
 * `docs/r12/verwechslungsmatrix.json` und den Zahlenteil von
 * `docs/r12/validierung.md` (zwischen den Markierungen) neu, dazu den
 * Vergleich mit dem eingefrorenen R11-Lauf
 * (`docs/r12/verwechslungsmatrix-r11.json`, Zähler vor R12.2):
 *
 *   KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts --project=phone --workers=1
 */

const VOLL = process.env.MOTION_MATRIX === '1'
const JSON_DATEI = new URL('../../docs/r12/verwechslungsmatrix.json', import.meta.url)
const MD_DATEI = new URL('../../docs/r12/validierung.md', import.meta.url)
const R11_DATEI = new URL('../../docs/r12/verwechslungsmatrix-r11.json', import.meta.url)
const MODELLE_DATEI = new URL('../../docs/r12/bewegungsmodelle.md', import.meta.url)
const ANFANG = '<!-- matrix:anfang (erzeugt von tests/motion/matrix.spec.ts, nicht von Hand ändern) -->'
const ENDE = '<!-- matrix:ende -->'
const V_ANFANG = '<!-- vergleich:anfang (erzeugt von tests/motion/matrix.spec.ts, nicht von Hand ändern) -->'
const V_ENDE = '<!-- vergleich:ende -->'

/** Den Text zwischen zwei Markierungen ersetzen. */
function ersetze(md: string, anfang: string, ende: string, inhalt: string): string {
  const i = md.indexOf(anfang)
  const j = md.indexOf(ende)
  expect(i, `Markierung ${anfang} in docs/r12/validierung.md`).toBeGreaterThanOrEqual(0)
  expect(j).toBeGreaterThan(i)
  return `${md.slice(0, i + anfang.length)}\n\n${inhalt}\n\n${md.slice(j)}`
}

/** Der eingefrorene Lauf gegen den Zähler vor R12.2 (R11). */
const r11 = (): MatrixDaten => JSON.parse(readFileSync(R11_DATEI, 'utf-8')) as MatrixDaten

function pruefeAufbau(m: Matrix) {
  expect(m.herkunft).toBe('synthetisch')
  expect(m.stufe).toBe(3)
  expect(m.stand.zaehler).toMatch(/^[0-9a-f]{16}$/)
  expect(m.stand.generator).toMatch(/^[0-9a-f]{16}$/)
  const a = m.teilA
  expect(a.zeilen).toEqual(m.regeln.map((r) => r.id))
  expect(a.spalten).toEqual(m.bewegungen.map((b) => b.id))
  for (const tab of [a.jeSatz, a.quote, a.laeufeMitZaehlung]) {
    expect(tab.length).toBe(a.zeilen.length)
    for (const row of tab) expect(row.length).toBe(a.spalten.length)
  }
  // «E» genau dort, wo die App die Regel für die Übung wählt; Störungen haben keine eigene Regel.
  m.bewegungen.forEach((b, c) => {
    const e = a.art.map((row) => row[c]).join('')
    expect(e.split('E').length - 1, b.id).toBe(b.eigeneRegel ? 1 : 0)
    if (b.eigeneRegel) expect(a.art[a.zeilen.indexOf(b.eigeneRegel)][c], b.id).toBe('E')
  })
  expect(a.diagonale.length).toBe(m.bewegungen.filter((b) => b.eigeneRegel).length)
  for (const d of a.diagonale as { wahr: number; korrekt: number; uebersehen: number; erkannt: number; falschPositiv: number }[]) {
    expect(d.korrekt + d.uebersehen).toBe(d.wahr)
    expect(d.korrekt + d.falschPositiv).toBe(d.erkannt)
  }
  expect(a.verwechslungen.every((v) => v.art !== 'E')).toBe(true)
  const b = m.teilB
  for (const z of b.zeilen) expect(z.length).toBe(b.spalten.length)
  for (const c of m.teilC.bewegungen) for (const row of c.gezaehlt) expect(row.length).toBe(c.varianten.length)
  // Die Ausgabe ist gültiges JSON und verliert nichts.
  expect(JSON.parse(alsJson(m))).toEqual(JSON.parse(JSON.stringify(m)))
}

test.describe('Verwechslungsmatrix', () => {
  test(VOLL ? 'voller Lauf: Bericht schreiben' : 'kleiner Lauf: Aufbau, Herkunft, Wiederholbarkeit', () => {
    test.setTimeout(VOLL ? 60 * 60_000 : 120_000)
    const m = verwechslungsmatrix({ umfang: VOLL ? 'voll' : 'klein', fortschritt: VOLL ? (s) => console.log(s) : undefined })
    pruefeAufbau(m)
    const json = `${alsJson(m)}\n`
    if (!VOLL) {
      expect(`${alsJson(verwechslungsmatrix({ umfang: 'klein' }))}\n`).toBe(json)
      return
    }
    writeFileSync(JSON_DATEI, json)
    let md = readFileSync(MD_DATEI, 'utf-8')
    md = ersetze(md, ANFANG, ENDE, alsMarkdown(m))
    md = ersetze(md, V_ANFANG, V_ENDE, alsVergleich(r11(), JSON.parse(json) as MatrixDaten))
    writeFileSync(MD_DATEI, md)
  })

  test('R11-Lauf eingefroren: Datei vollständig, Vergleich lässt sich bilden', () => {
    expect(existsSync(R11_DATEI)).toBe(true)
    const v = r11()
    // Stand vor R12.2: Zähler mit Rückfall auf die vier Muster-Regeln.
    expect(v.format).toBe('kydon.verwechslungsmatrix.v1')
    expect(v.stand.zaehler).toBe('3c4e5efda413d3db')
    expect(v.teilA.zeilen.filter((r) => r.startsWith('pattern_')).length).toBe(4)
    // Dieselben Bewegungen wie heute (gleiche Keime): der Vergleich ist Zelle für Zelle möglich.
    expect(v.teilA.spalten).toEqual(bewegungen().map((b) => b.id))
    const md = alsVergleich(v, v)
    for (const id of R11_FEHLZAEHLUNG) expect(md, id).toContain(`| ${id} |`)
  })

  test('bekannte Grenzen: Regeln und Bewegungen gibt es, die Fundstelle auch', () => {
    const regeln = new Set(CAMERA_EXERCISES.map((r) => r.id))
    const bew = new Set(bewegungen().map((b) => b.id))
    const doku = readFileSync(MODELLE_DATEI, 'utf-8')
    for (const g of BEKANNTE_GRENZEN) {
      for (const r of g.regeln) expect(regeln.has(r), r).toBe(true)
      for (const b of g.bewegungen) expect(bew.has(b), b).toBe(true)
      for (const abschnitt of g.quelle.match(/§\d+/g) ?? []) expect(doku, `${g.quelle}`).toMatch(new RegExp(`^## ${abschnitt.slice(1)} `, 'm'))
    }
  })
})
