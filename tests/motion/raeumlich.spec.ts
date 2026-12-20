import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { alsMarkdown, vergleich, VERFAHREN } from './raeumlich'
import { TIEFENMODELLE } from './tiefe'

/**
 * Vergleich 2D / räumlich / adaptiv / Obergrenze (R12.19a).
 *
 * Ohne Umgebungsvariable: kleiner Lauf — Aufbau und Wiederholbarkeit.
 * Mit `MOTION_RAEUMLICH=1`: voller Lauf über die Aufnahmen von Teil A der
 * Verwechslungsmatrix, schreibt `docs/r12/raeumlich.json` und die Tabellen in
 * `docs/r12/raeumlich.md` (zwischen den Markierungen). `MOTION_TIEFE=leicht|schwer`
 * rechnet mit einem anderen Tiefenrauschmodell (Datei `raeumlich-<modell>.json`).
 *
 *   KYDON_NO_SERVER=1 MOTION_RAEUMLICH=1 npx playwright test tests/motion/raeumlich.spec.ts --project=phone --workers=1
 */
const VOLL = process.env.MOTION_RAEUMLICH === '1'
const MODELL = (process.env.MOTION_TIEFE ?? 'mittel') as keyof typeof TIEFENMODELLE
const ANFANG = `<!-- raeumlich:${MODELL}:anfang (erzeugt von tests/motion/raeumlich.spec.ts, nicht von Hand ändern) -->`
const ENDE = `<!-- raeumlich:${MODELL}:ende -->`

test('Verfahren im Vergleich', () => {
  test.setTimeout(VOLL ? 120 * 60_000 : 300_000)
  // Entwicklungsläufe: nur einzelne Verfahren, Ausgabe in eine eigene Datei (nicht in die Doku).
  const nur = process.env.MOTION_VERFAHREN?.split(',') as typeof VERFAHREN | undefined
  // Kalibrierung der Tiefenverlässlichkeit (eigene Keime, abweichende Parameter): nur zusammen mit MOTION_VERFAHREN, nie in die Doku.
  const kalibrierung = nur && process.env.MOTION_KALIBRIERUNG ? JSON.parse(process.env.MOTION_KALIBRIERUNG) : undefined
  const v = vergleich({ umfang: VOLL ? 'voll' : 'klein', verfahren: nur, tiefe: TIEFENMODELLE[MODELL], mitBildraten: VOLL && !process.env.MOTION_OHNE_BILDRATEN, fortschritt: VOLL ? (s) => console.log(s) : undefined, kalibrierung })
  expect(v.herkunft).toBe('synthetisch')
  if (nur) {
    writeFileSync(process.env.MOTION_AUSGABE ?? '/dev/stdout', `${JSON.stringify(v, null, 1)}\n`)
    return
  }
  expect(Object.keys(v.verfahren)).toEqual(VERFAHREN)
  for (const k of VERFAHREN) {
    const g = v.verfahren[k].eigen.gesamt
    expect(g.korrekt).toBeLessThanOrEqual(Math.min(g.wahr, g.erkannt))
  }
  if (!VOLL) {
    // Reine Funktionen: derselbe Lauf gibt dieselben Zahlen.
    expect(JSON.stringify(vergleich({ umfang: 'klein', tiefe: TIEFENMODELLE[MODELL], mitBildraten: false }))).toBe(JSON.stringify(v))
    return
  }
  writeFileSync(new URL(`../../docs/r12/raeumlich${MODELL === 'mittel' ? '' : `-${MODELL}`}.json`, import.meta.url), `${JSON.stringify(v, null, 1)}\n`)
  const datei = new URL('../../docs/r12/raeumlich.md', import.meta.url)
  const md = readFileSync(datei, 'utf-8')
  const i = md.indexOf(ANFANG)
  const j = md.indexOf(ENDE)
  expect(i, ANFANG).toBeGreaterThanOrEqual(0)
  writeFileSync(datei, `${md.slice(0, i + ANFANG.length)}\n\n${alsMarkdown(v)}\n\n${md.slice(j)}`)
})
