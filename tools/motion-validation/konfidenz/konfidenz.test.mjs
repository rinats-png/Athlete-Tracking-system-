/**
 * Prüffälle R13.21-C (Konfidenz-Ablation): Abbildungen, Varianten, Statistik,
 * Brücke zum App-Zähler. `node --test tools/motion-validation/konfidenz/konfidenz.test.mjs`
 *
 * Die Gleichheitsprobe gegen die gespeicherte Browser-Zählung läuft nur, wenn
 * die Daten unter $KYDON_DATEN liegen (sonst übersprungen).
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { ladeTs } from '../mehrfach/variante.mjs'
import { binomCdf, gepaart, losoSchwelle, mcnemarExakt, newcombeGepaart, waehleSchwelle, wilson } from './statistik.mjs'
import { ABBILDUNG, BELEGT, bildeVariante, gleicheBilder, katalog, quantilAbgleich, SCHWELLEN } from './varianten.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const nah = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)

test('Abbildungen: skaliert(τ) und schwelle(τ) erkennen dieselben Punkte (≥ 0,5)', () => {
  for (const tau of [0.2, 0.3, 0.4]) {
    const s = ABBILDUNG.schwelle(tau)
    const k = ABBILDUNG.skaliert(tau)
    for (let v = 0; v <= 1.2; v += 0.01) assert.equal(s(v) >= 0.5, k(v) >= 0.5, `τ=${tau} v=${v}`)
  }
  assert.equal(ABBILDUNG.roh()(1.17), 1)
  assert.equal(ABBILDUNG.eins()(0), 1)
  assert.equal(ABBILDUNG.schwelle(0.3)(0.3), 1)
  assert.equal(ABBILDUNG.schwelle(0.3)(0.2999), 0)
  assert.deepEqual(SCHWELLEN.slice(0, 3), [0.05, 0.1, 0.15])
  assert.equal(SCHWELLEN.at(-1), 0.9)
})

test('Quantil-Abgleich: monoton, trifft die Zielverteilung, Gleichstände über den mittleren Rang', () => {
  const quelle = new Map([[25, Array.from({ length: 101 }, (_, i) => 0.5 + i / 200)]]) // 0,5 … 1,0
  const ziel = new Map([[25, Array.from({ length: 101 }, (_, i) => i / 100)]]) // 0 … 1
  const f = quantilAbgleich(quelle, ziel)(25)
  let vor = -Infinity
  for (let v = 0.4; v <= 1.1; v += 0.01) {
    const y = f(v)
    assert.ok(y >= vor - 1e-12)
    vor = y
  }
  nah(f(0.75), 0.5, 0.01) // Median → Median
  assert.equal(quantilAbgleich(quelle, ziel)(26), null) // Gelenk ohne Daten
  const g = quantilAbgleich(new Map([[0, [1, 1, 1, 1]]]), new Map([[0, [0, 0.2, 0.4, 0.6, 0.8]]]))(0)
  nah(g(1), 0.4, 1e-9) // alle gleich → Mitte
})

const bild = (ms, raw, extra = {}) => ({ ms, ausgelassen: false, raw, aspect: 0.5625, ...extra })
const raw33 = (vis) => Array.from({ length: 33 }, (_, j) => [j / 100, 0.5, 0, vis(j), vis(j)])

test('Varianten: Auslassungen, Bilder ohne Person, unbelegte Plätze, Kreuztausch', () => {
  const pos = [bild(0, raw33(() => 0.4)), bild(33.333, null), bild(66.667, raw33(() => 0.4), { ausgelassen: true }), bild(100, raw33(() => 0.4))]
  const vis = [bild(0, raw33((j) => j / 40)), bild(33.333, raw33(() => 1)), bild(66.667, raw33(() => 1), { ausgelassen: true }), bild(100, null)]
  assert.ok(gleicheBilder(pos, vis))
  assert.ok(!gleicheBilder(pos, vis.slice(1)))
  const v = bildeVariante({ pos, vis, abb: ABBILDUNG.roh(), nurBelegt: true })
  assert.equal(v.length, 3) // ausgelassenes Bild fällt weg
  assert.deepEqual(v.map((b) => b.t), [0, 0.033333, 0.1])
  assert.equal(v[1].punkte, null) // Position ohne Person
  assert.equal(v[2].punkte, null) // Sichtbarkeitsquelle ohne Person
  for (let j = 0; j < 33; j++) {
    const erwartet = BELEGT.includes(j) ? Math.min(1, j / 40) : 0
    nah(v[0].punkte[j].visibility, erwartet, 1e-12)
    nah(v[0].punkte[j].x, j / 100, 1e-12) // Position aus der Positionsquelle
  }
  const alle = bildeVariante({ pos, vis, abb: ABBILDUNG.roh(), nurBelegt: false })
  nah(alle[0].punkte[1].visibility, 1 / 40, 1e-12)
  const namen = katalog({ quantil: null }).map((x) => x.name)
  for (const n of ['rt-roh', 'rt-schwelle-0.30', 'rt-skaliert-0.30', 'rt-eins', 'rt-mpvis', 'mp', 'mp-teilmenge', 'mp-rtroh', 'mp-rtschwelle-0.30', 'mp-schwelle-0.30', 'mp-eins']) assert.ok(namen.includes(n), n)
  assert.ok(!namen.includes('rt-quantil'))
  assert.equal(new Set(namen).size, namen.length)
})

test('Statistik: McNemar exakt, Wilson, Newcombe, Vorzeichen', () => {
  nah(binomCdf(0, 5), 1 / 32, 1e-12)
  nah(mcnemarExakt(0, 5), 0.0625, 1e-9)
  nah(mcnemarExakt(2, 16), 2 * binomCdf(2, 18), 1e-12)
  assert.equal(mcnemarExakt(3, 3), 1)
  assert.equal(mcnemarExakt(0, 0), 1)
  const [l, u] = wilson(5, 10)
  nah(l, 0.2366, 1e-4)
  nah(u, 0.7634, 1e-4)
  for (const [a, b, c, d] of [[12, 9, 2, 21], [104, 2, 16, 9], [50, 0, 0, 50]]) {
    const n = a + b + c + d
    const diff = (c - b) / n
    const [lo, hi] = newcombeGepaart(a, b, c, d)
    assert.ok(lo <= diff && diff <= hi && lo >= -1 && hi <= 1, `${[a, b, c, d]}: ${lo} ${diff} ${hi}`)
  }
  const [lo0, hi0] = newcombeGepaart(50, 0, 0, 50)
  assert.ok(lo0 < 0 && hi0 > 0)
  const p = [...Array(10)].map((_, i) => ({ person: `P${i % 5}`, a: i < 3, b: i < 8 }))
  const s = gepaart(p, { ziehungen: 500 })
  assert.equal(s.A, 3)
  assert.equal(s.B, 8)
  assert.equal(s.nurB, 5)
  assert.equal(s.nurA, 0)
  nah(s.mcnemarP, 0.0625, 1e-9)
  assert.ok(s.bootstrapPersonen95[0] <= s.differenz && s.differenz <= s.bootstrapPersonen95[1])
})

test('Schwellenwahl: Mitte des längsten Plateaus, LOSO bewertet nur die ausgelassene Person', () => {
  const kurve = new Map()
  const werte = { 0.1: [5, 5], 0.2: [6, 5], 0.3: [6, 5], 0.4: [6, 5], 0.5: [4, 9] } // [A, B]
  for (const [tau, [a, b]] of Object.entries(werte)) kurve.set(Number(tau), new Map([['A', { richtig: a, n: 10 }], ['B', { richtig: b, n: 10 }]]))
  assert.deepEqual(waehleSchwelle(kurve), { tau: 0.5, richtig: 13, plateau: [0.5, 0.5] })
  assert.equal(waehleSchwelle(kurve, 'B').tau, 0.3) // nur A: Plateau 0,2–0,4
  const l = losoSchwelle(kurve)
  assert.deepEqual(l.falten.map((f) => [f.person, f.tau, f.richtig]), [['A', 0.5, 4], ['B', 0.3, 5]])
  assert.equal(l.richtig, 9)
})

test('Brücke zum App-Zähler: Regel wie die App, ohne Person nichts gezählt', async () => {
  const { mod } = await ladeTs(path.join(HIER, 'zaehler.ts'))
  assert.equal(mod.regelFuer('EX_STR_BAR_003_KREUZHEBEN').id, 'deadlift')
  assert.equal(mod.regelFuer('back_squat').id, 'back_squat')
  assert.throws(() => mod.regelFuer('gibt_es_nicht'))
  const leer = Array.from({ length: 60 }, (_, i) => ({ t: i / 30, punkte: null, aspect: 0.5625 }))
  const l = mod.zaehle(leer, 'EX_STR_BAR_003_KREUZHEBEN')
  assert.equal(l.anzahl, 0)
  assert.equal(l.verworfen.length, 0)
})

const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const ZAEHLUNG = path.join(DATEN, '_ergebnisse/mydeadlift/altpose/rtmpose-m-halpe26/zaehlung')
test('Gleichheitsprobe: Node-Brücke = gespeicherte Browser-Zählung (5 Videos)', { skip: !existsSync(ZAEHLUNG) && 'keine Daten' }, async () => {
  const { ladeVideos, REGEL } = await import('./ablation.mjs')
  const { mod } = await ladeTs(path.join(HIER, 'zaehler.ts'))
  const videos = ladeVideos().filter((v) => v.gespeichert).slice(0, 5)
  const kat = katalog({ quantil: null })
  for (const v of videos) {
    for (const [name, art] of [['rt-roh', 'roh'], ['rt-schwelle-0.30', 'schwelle'], ['mp', 'mediapipe']]) {
      const l = mod.zaehle(kat.find((x) => x.name === name).bilde(v.rt, v.mp), REGEL)
      const s = v.gespeichert.varianten[art].auswertung.regeln.find((r) => r.summary.ruleId === 'deadlift').summary
      assert.equal(l.anzahl, s.reps.length, `${v.id} ${name}`)
      assert.deepEqual(l.verworfen.map((c) => c.grund), s.skipped.map((c) => c.assessment.reason), `${v.id} ${name}`)
    }
  }
})
