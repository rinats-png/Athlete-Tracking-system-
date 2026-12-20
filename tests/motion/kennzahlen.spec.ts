import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { werteProbeAus, type Bewegungsprobe } from '../../src/domain/motionValidation'
import { bericht, berichtAlsMarkdown, berichte, kennzahlenDokument, fallAusProbe, kennzahlen, type Bericht, type Fall } from './kennzahlen'
import { bewegungen, generatorStand, zaehlerStand } from './matrix'
import { KOERPER_BY_ID } from './koerper'
import { abstimmung, PRUEF_KOERPER, pruefSzenario, pruefung, unterstuetzt } from './pruefdaten'
import { alleRegeln } from './zaehler'

/**
 * Kennzahlen der Bewegungserkennung (R12.19b).
 *
 * Ohne Umgebungsvariable: Rechnung an Hand gebauter Fälle, Anschluss realer
 * Proben, kleiner Lauf beider Datensätze. KEINE Erwartungen an die
 * Zählgenauigkeit (die Kennzahlen sind ein Bericht).
 *
 * Mit `MOTION_KENNZAHLEN=1`: voller Lauf, schreibt `docs/r12/kennzahlen.json`
 * und `docs/r12/kennzahlen.md`; Vergleichsbasis ist der eingefrorene Stand vor
 * R12.19b (`docs/r12/kennzahlen-r12-18.json`, gleicher Generator, gleiche
 * Keime, Zähler vor R12.19b):
 *
 *   KYDON_NO_SERVER=1 MOTION_KENNZAHLEN=1 npx playwright test tests/motion/kennzahlen.spec.ts --project=phone --workers=1
 */

const VOLL = process.env.MOTION_KENNZAHLEN === '1'
const JSON_DATEI = new URL('../../docs/r12/kennzahlen.json', import.meta.url)
const MD_DATEI = new URL('../../docs/r12/kennzahlen.md', import.meta.url)
const VORHER_DATEI = new URL('../../docs/r12/kennzahlen-r12-18.json', import.meta.url)

const f = (o: Partial<Fall>): Fall => ({ datensatz: 'x', rolle: 'abstimmung', herkunft: 'synthetisch', bewegung: 'b', regel: 'r', art: 'eigen', unterstuetzt: true, merkmale: {}, wahr: 0, erkannt: 0, korrekt: 0, zyklen: null, nichtBewertbar: null, ...o })

test.describe('Kennzahlen: Rechnung', () => {
  test('Präzision, Trefferquote, F1, FP, FN, exakte Sätze, MAE, nicht bewertbar', () => {
    const k = kennzahlen([
      f({ wahr: 8, erkannt: 8, korrekt: 8, zyklen: 8, nichtBewertbar: 0 }),
      f({ wahr: 8, erkannt: 6, korrekt: 5, zyklen: 10, nichtBewertbar: 3 }),
    ])
    expect(k).toEqual({ saetze: 2, wahr: 16, erkannt: 14, korrekt: 13, falschPositiv: 1, uebersehen: 3, praezision: 0.929, trefferquote: 0.813, f1: 0.867, nichtBewertbar: 0.167, exakt: 0.5, maeJeSatz: 1 })
    expect(kennzahlen([])).toMatchObject({ saetze: 0, praezision: null, trefferquote: null, exakt: null })
  })

  test('fremde Paare: Quote je wahre Wiederholung, Störungen je Satz; unterstützt getrennt', () => {
    const b = bericht([
      f({ regel: 'r', bewegung: 'a', art: 'eigen', wahr: 8, erkannt: 8, korrekt: 8 }),
      f({ regel: 'q', bewegung: 'a', art: 'fremd', wahr: 8, erkannt: 4, unterstuetzt: true }),
      f({ regel: 'q', bewegung: 'a', art: 'fremd', wahr: 8, erkannt: 0, unterstuetzt: false }),
      f({ regel: 'q', bewegung: 'stehen', art: 'fremd', wahr: 0, erkannt: 1 }),
    ])
    expect(b.fremd.paare).toEqual([
      { regel: 'q', bewegung: 'stehen', art: 'fremd', saetze: 1, wahr: 0, erkannt: 1, quote: 1, quoteUnterstuetzt: 1 },
      { regel: 'q', bewegung: 'a', art: 'fremd', saetze: 2, wahr: 16, erkannt: 4, quote: 0.25, quoteUnterstuetzt: 0.5 },
    ])
    expect(b.fremd).toMatchObject({ mitZaehlung: 2, ab50: 1, ueber10: 2 })
  })

  test('Datensatz ist eine Dimension: ein Bericht je Datensatz, gemischte Herkunft bricht ab', () => {
    expect(berichte([f({ datensatz: 'a' }), f({ datensatz: 'b' })]).map((x) => x.datensatz)).toEqual(['a', 'b'])
    expect(() => bericht([f({ datensatz: 'a' }), f({ datensatz: 'b' })])).toThrow(/mehrere Datensätze/)
    expect(() => bericht([f({}), f({ herkunft: 'real', rolle: 'abstimmung' })])).toThrow(/mischt Herkünfte/)
  })

  test('weitere Merkmale (z. B. Person für R13) werden wie die Standarddimensionen aufgeschlüsselt', () => {
    const b = bericht([f({ merkmale: { person: 'S01' }, wahr: 1, erkannt: 1, korrekt: 1 }), f({ merkmale: { person: 'S02' }, wahr: 1 })])
    expect(Object.keys(b.alle.je.person)).toEqual(['S01', 'S02'])
    expect(b.alle.je.person.S02.trefferquote).toBe(0)
  })

  test('reale Probe (kydon.bewegung.v1) → Fall: dieselben Kennzahlen', () => {
    const probe: Bewegungsprobe = {
      format: 'kydon.bewegung.v1',
      herkunft: 'real',
      messsystem: 'hand',
      lizenz: 'I',
      aufnahme: { id: 'p1', ansicht: 'seitlich', bildrate: 30 },
      uebung: { ausgefuehrt: 'kreuzheben', regel: 'deadlift' },
      markierung: { durch: 'Prüfer', wiederholungen: [{ start: 1, ende: 3 }, { start: 4, ende: 6 }] },
      zaehlung: { ereignisse: [2.9, 5.9] },
    }
    const fall = fallAusProbe(werteProbeAus(probe), { datensatz: 'real:test', eigeneRegel: () => 'deadlift', unterstuetzt: true, merkmale: { ansicht: 'seitlich', person: 'S01' } })
    expect(fall).toMatchObject({ rolle: 'real', herkunft: 'real', art: 'eigen', wahr: 2, erkannt: 2, korrekt: 2 })
    const b = bericht([fall])
    expect(b.unterstuetzt.gesamt).toMatchObject({ praezision: 1, trefferquote: 1, exakt: 1 })
    expect(berichtAlsMarkdown(b)).toContain('reale Aufnahmen')
  })
})

test.describe('Kennzahlen: Datensätze', () => {
  test('unterstützte Ansicht: Regelansicht; schräg nur mit Modell, das schräg trägt', () => {
    const r = (id: string) => alleRegeln().find((x) => x.id === id)!
    expect(unterstuetzt(r('back_squat'), 'seitlich')).toBe(true)
    expect(unterstuetzt(r('back_squat'), 'seitlich_rechts')).toBe(true)
    expect(unterstuetzt(r('back_squat'), 'frontal')).toBe(false)
    expect(unterstuetzt(r('back_squat'), 'schraeg')).toBe(false)
    expect(unterstuetzt(r('pull_up'), 'schraeg')).toBe(true)
  })

  test('kleiner Lauf: Abstimmung und Prüfung getrennt gekennzeichnet, Prüfdaten mit eigenen Keimen und Körperbauten', () => {
    const a = abstimmung({ umfang: 'klein' })
    const p = pruefung({ umfang: 'klein' })
    expect(new Set(a.map((x) => x.rolle))).toEqual(new Set(['abstimmung']))
    expect(new Set(p.map((x) => x.rolle))).toEqual(new Set(['pruefung']))
    for (const k of PRUEF_KOERPER) expect(KOERPER_BY_ID.get(k.id)).toBe(k)
    const b0 = bewegungen().find((b) => b.id === 'kniebeuge')!
    expect(new Set(Array.from({ length: 12 }, (_, i) => pruefSzenario(b0, i, 0).sz.koerper)).size).toBe(7)
    expect(Math.min(...Array.from({ length: 12 }, (_, i) => pruefSzenario(b0, i, 0).sz.seed!))).toBeGreaterThanOrEqual(5000)
    expect(new Set(p.map((x) => x.merkmale.modell))).toEqual(new Set(['lite', 'full', 'heavy']))
    for (const b of [bericht(a), bericht(p)]) {
      expect(b.alle.gesamt.saetze).toBeGreaterThan(0)
      expect(b.herkunft).toBe('synthetisch')
    }
  })
})

test.describe('Kennzahlen: voller Lauf', () => {
  test.skip(!VOLL, 'nur mit MOTION_KENNZAHLEN=1 (Bericht, ca. 30 min)')
  test.setTimeout(3 * 60 * 60 * 1000)

  test('docs/r12/kennzahlen.json und .md neu schreiben', () => {
    const log = (t: string) => process.stdout.write(`${t}\n`)
    const nach = [bericht(abstimmung({ umfang: 'voll', fortschritt: log })), bericht(pruefung({ umfang: 'voll', fortschritt: log }))]
    const vorher = existsSync(VORHER_DATEI) ? (JSON.parse(readFileSync(VORHER_DATEI, 'utf-8')) as { berichte: Bericht[] }).berichte : []
    const stand = { zaehler: zaehlerStand(), generator: generatorStand() }
    writeFileSync(JSON_DATEI, `${JSON.stringify({ format: 'kydon.kennzahlen.v1', herkunft: 'synthetisch', stufe: 3, stand, berichte: nach }, null, 1)}\n`)
    const md = kennzahlenDokument(nach, vorher, stand)
    writeFileSync(MD_DATEI, `${md}\n`)
    expect(nach.map((b) => b.rolle)).toEqual(['abstimmung', 'pruefung'])
  })
})
