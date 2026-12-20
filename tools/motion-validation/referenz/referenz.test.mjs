/**
 * Prüffälle für den Referenzvergleich R13-B (node --test). Ohne Datensatz:
 * nur künstliche Punkte, damit die Prüfung überall läuft.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { teile, SEED } from './split.mjs'
import { gauss, kamera, keim, knie3d, projiziere, SEITENVERHAELTNIS, zeitreihe } from './projektion.mjs'
import { f1, median, pearson, spearman } from './statistik.mjs'
import { innenFenster, mitHjc } from './m_auswerten.mjs'
import { ladeBruecke } from './bruecke.mjs'
import { kameraFuer, projiziereSicher, Sammler, winkel2, winkel3 } from './gemeinsam.mjs'
import { bildIndizes } from './n_auswerten.mjs'
import { ordneZu, referenzKadenz, referenzKontakte } from './p_auswerten.mjs'

const ACHSEN = { vorn: [0, -1, 0], links: [1, 0, 0], oben: [0, 0, 1], beckenMitte: [0, 0, 0.95] }

/** Stehende Figur mit Kniewinkel `knie` (Grad) im Raum; Körper blickt nach −y, links = +x. */
function figur(knie = 180, huefteBeug = 0) {
  const p = Array.from({ length: 33 }, () => [0, 0, 1.5])
  const ober = 0.45
  const unter = 0.45
  const b = ((180 - knie) * Math.PI) / 180
  // Unterschenkel senkrecht kippend nach vorn, Oberschenkel symmetrisch nach hinten
  for (const [s, x] of [[0, 0.1], [1, -0.1]]) {
    const knoechel = [x, 0, 0.08]
    const kn = [x, -unter * Math.sin(b / 2), 0.08 + unter * Math.cos(b / 2)]
    const hu = [x, kn[1] + ober * Math.sin(b / 2), kn[2] + ober * Math.cos(b / 2)]
    const h = (huefteBeug * Math.PI) / 180
    const sch = [x * 1.6, hu[1] - 0.5 * Math.sin(h), hu[2] + 0.5 * Math.cos(h)]
    p[23 + s] = hu
    p[25 + s] = kn
    p[27 + s] = knoechel
    p[29 + s] = [x, 0.05, 0.05]
    p[31 + s] = [x, -0.15, 0.03]
    p[11 + s] = sch
    p[13 + s] = [sch[0], sch[1] - 0.1, sch[2] - 0.25]
    p[15 + s] = [sch[0] * 0.5, sch[1] - 0.25, sch[2] - 0.2]
    p[17 + s] = p[15 + s]
    p[19 + s] = p[15 + s]
    p[21 + s] = p[15 + s]
  }
  p[0] = [0, p[11][1] - 0.1, p[11][2] + 0.2]
  for (let i = 1; i <= 10; i++) p[i] = [0, p[0][1], p[0][2]]
  p[7] = [0.08, p[11][1], p[11][2] + 0.2]
  p[8] = [-0.08, p[11][1], p[11][2] + 0.2]
  return p
}

test('Personentrennung: fest, vollständig, überschneidungsfrei', () => {
  const ids = Array.from({ length: 11 }, (_, i) => `S${String(i + 1).padStart(2, '0')}`)
  const a = teile(ids, { kalibrierung: 2, test: 3 })
  const b = teile([...ids].reverse(), { kalibrierung: 2, test: 3 })
  assert.deepEqual(a, b)
  assert.equal(a.seed, SEED)
  const alle = [...a.entwicklung, ...a.kalibrierung, ...a.test]
  assert.equal(new Set(alle).size, 11)
  assert.equal(a.test.length, 3)
  assert.equal(a.kalibrierung.length, 2)
  const fest = JSON.parse(readFileSync(new URL('./split-m.json', import.meta.url)))
  assert.deepEqual({ e: fest.entwicklung, k: fest.kalibrierung, t: fest.test }, { e: a.entwicklung, k: a.kalibrierung, t: a.test })
})

test('Projektion seitlich: Kniewinkel in der Bildebene bleibt erhalten', async () => {
  const b = await ladeBruecke()
  for (const knie of [170, 120, 80]) {
    const p = figur(knie)
    assert.ok(Math.abs(knie3d(p, 0) - knie) < 1e-6)
    const lm = projiziere(p, kamera(ACHSEN, 'seite_rechts'))
    // nahe Seite (rechts) sichtbarer als ferne
    assert.ok(lm[26].visibility > lm[25].visibility)
    const w = b.jointAngle(lm[24], lm[26], lm[28], SEITENVERHAELTNIS)
    // Perspektive verzerrt nur wenig (Bein parallel zur Bildebene, 2,5 m Abstand)
    assert.ok(Math.abs(w - knie) < 1.5, `${w} gegen ${knie}`)
  }
})

test('Projektion von vorn: linke Körperseite erscheint rechts im Bild', () => {
  const lm = projiziere(figur(170), kamera(ACHSEN, 'front'))
  assert.ok(lm[23].x > lm[24].x)
  const s = projiziere(figur(170), kamera(ACHSEN, 'seite_rechts'))
  // seitlich liegen beide Hüften fast übereinander
  assert.ok(Math.abs(s[23].x - s[24].x) < Math.abs(lm[23].x - lm[24].x) / 5)
})

test('Rauschen: reproduzierbar je Keim, Mittel ≈ 0, Streuung ≈ 1', () => {
  const g1 = gauss(keim('a'))
  const g2 = gauss(keim('a'))
  const xs = Array.from({ length: 20000 }, () => g1())
  assert.equal(xs[0], g2())
  const m = xs.reduce((s, x) => s + x, 0) / xs.length
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length)
  assert.ok(Math.abs(m) < 0.03)
  assert.ok(Math.abs(sd - 1) < 0.03)
})

test('Zeitreihe: Abtastung und Standphase', () => {
  const n = 101
  const roh = new Float32Array(n * 33 * 3)
  for (let k = 0; k < n; k++) for (let i = 0; i < 33; i++) roh[(k * 33 + i) * 3 + 2] = k / 100
  const z = zeitreihe(roh, n, 10, 100, 30, 0.5)
  const satz = z.filter((f) => !f.stand)
  assert.equal(satz.length, 31)
  assert.ok(Math.abs(satz[15].p3[0][2] - 0.5) < 1e-6)
  assert.equal(z.filter((f) => f.stand && f.t < 10).length, 15)
  assert.equal(z[0].p3[0][2], 0)
  assert.ok(z.every((f, i) => i === 0 || f.t > z[i - 1].t))
})

test('Hüftzentren ersetzen nur die Punkte 23 und 24', () => {
  const roh = new Float32Array(2 * 33 * 3).fill(1)
  const hjc = new Float32Array(2 * 2 * 3).fill(7)
  const out = mitHjc(roh, hjc, 2)
  assert.equal(out[(33 + 23) * 3], 7)
  assert.equal(out[(33 + 24) * 3 + 2], 7)
  assert.equal(out[(33 + 25) * 3], 1)
  assert.equal(roh[23 * 3], 1)
})

test('Innenfenster: ohne die angeschnittenen Randwiederholungen', () => {
  const wdh = [0, 1, 2, 3].map((i) => ({ beginn: i * 2, ende: i * 2 + 2 }))
  const f = innenFenster(wdh)
  assert.equal(f.markiert.length, 2)
  assert.equal(f.von, 2)
  assert.equal(f.bis, 7)
})

test('Statistik: Pearson, Spearman, Median, F1', () => {
  assert.ok(Math.abs(pearson([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-12)
  assert.ok(Math.abs(spearman([1, 2, 3, 4], [1, 4, 9, 100]) - 1) < 1e-12)
  assert.equal(pearson([1, 2], [1, 2]), null)
  assert.equal(median([3, 1, 2, 10]), 2.5)
  assert.equal(f1(1, 0.5), 2 / 3)
})

test('Echter KYDON-Zähler zählt künstliche Goblet-Kniebeugen aus der Projektion', async () => {
  const b = await ladeBruecke()
  const cam = kamera(ACHSEN, 'seite_rechts')
  const bilder = []
  const n = 4
  // 1 s Stand, dann n Wiederholungen à 2 s (Knie 175° → 80° → 175°, Hüfte beugt etwa gleich weit), 1 s Stand
  for (let k = 0; k <= 30 * (2 + 2 * n); k++) {
    const t = k / 30
    const phase = t < 1 || t > 1 + 2 * n ? 0 : (1 - Math.cos(Math.PI * (t - 1))) / 2
    const knie = 175 - 95 * phase
    bilder.push({ t, punkte: projiziere(figur(knie, (175 - knie) * 0.5), cam) })
  }
  const l = b.zaehleBilder(bilder, 'front_squat', SEITENVERHAELTNIS)
  assert.equal(l.wdh.length, n, JSON.stringify(l.verworfen))
  const v = b.vergleicheZaehlung(Array.from({ length: n }, (_, i) => ({ start: 1 + 2 * i, ende: 3 + 2 * i })), l.ereignisse)
  assert.equal(v.korrekt, n)
  assert.ok(l.ansicht.filter((a) => a === 'side').length > 0.9 * l.ansicht.length)
})

// --- R13-B2 (ARKit gegen Vicon, FreeMoCap gegen Qualisys) ------------------------------------------

test('Personentrennung N und P: aus Seed und Personenliste reproduzierbar', () => {
  const n = teile(Array.from({ length: 10 }, (_, i) => `Sub${i}`), { kalibrierung: 2, test: 3 })
  const fn = JSON.parse(readFileSync(new URL('./split-n.json', import.meta.url)))
  assert.deepEqual({ e: fn.entwicklung, k: fn.kalibrierung, t: fn.test }, { e: n.entwicklung, k: n.kalibrierung, t: n.test })
  const p = teile(Array.from({ length: 6 }, (_, i) => `sub-00${i + 1}`), { kalibrierung: 1, test: 2 })
  const fp = JSON.parse(readFileSync(new URL('./split-p.json', import.meta.url)))
  assert.deepEqual({ e: fp.entwicklung, k: fp.kalibrierung, t: fp.test }, { e: p.entwicklung, k: p.kalibrierung, t: p.test })
})

test('30-Hz-Bilder aus 60 Hz: jedes zweite, Lücken bleiben Lücken', () => {
  const t = Array.from({ length: 61 }, (_, i) => i / 60)
  assert.equal(bildIndizes(t).length, 31)
  // Lücke von 0,2 s: kein erfundenes Bild dazwischen
  const mitLuecke = [...t.slice(0, 30), ...t.slice(42)]
  const idx = bildIndizes(mitLuecke)
  for (let i = 1; i < idx.length; i++) assert.ok(mitLuecke[idx[i]] - mitLuecke[idx[i - 1]] > 1 / 30 - 1e-3)
})

test('Kamera links30 liegt zwischen frontal und seitlich', () => {
  const p = figur(170)
  const f = projiziereSicher(p, kameraFuer(ACHSEN, 'front'), [11, 12, 23, 24])
  const s = projiziereSicher(p, kameraFuer(ACHSEN, 'seite_links'), [11, 12, 23, 24])
  const m = projiziereSicher(p, kameraFuer(ACHSEN, 'links30'), [11, 12, 23, 24])
  const breite = (q) => Math.abs(q[11].x - q[12].x)
  assert.ok(breite(m) < breite(f) && breite(m) > breite(s))
  assert.ok(Math.abs(breite(m) / breite(f) - Math.cos(Math.PI / 6)) < 0.08)
})

test('Projektion sicher: Füller und Lücken unsichtbar, Winkel wie im Raum', () => {
  const p = figur(120)
  p[25] = [NaN, NaN, NaN]
  const q = projiziereSicher(p, kameraFuer(ACHSEN, 'seite_rechts'), [23, 24, 25, 26, 27, 28])
  assert.equal(q[25].visibility, 0)
  assert.equal(q[0].visibility, 0)
  assert.ok(q[26].visibility > 0)
  assert.equal(winkel3(p[23], p[25], p[27]), null)
  assert.ok(Math.abs(winkel3(p[24], p[26], p[28]) - 120) < 1e-6)
  assert.ok(Math.abs(winkel2(q[24], q[26], q[28]) - 120) < 1.5)
})

test('Sammler: Bias, MAE, P95 je Schlüssel und Personenzahl', () => {
  const s = new Sammler()
  for (const x of [1, -1, 3, -3]) s.add('a', 'p1', x)
  s.add('a', 'p2', NaN)
  s.add('a', 'p2', 0)
  const z = s.zusammen((x) => x).a
  assert.equal(z.n, 5)
  assert.equal(z.personen, 2)
  assert.equal(z.bias, 0)
  assert.equal(z.mae, 8 / 5)
  assert.equal(z.p95, 3)
})

test('Gang: Referenzkadenz, Kontaktzeit und Zuordnung der Aufsätze', () => {
  const e = { L: { aufsatz: [0, 1, 2], abdruck: [0.3, 1.3, 2.3] }, R: { aufsatz: [0.5, 1.5, 2.5], abdruck: [0.8, 1.8] } }
  assert.equal(referenzKadenz(e), 120)
  const r = referenzKontakte(e, 'R')
  assert.ok(Math.abs(r[0].kontakt - 0.3) < 1e-9)
  assert.equal(r[2].abdruck, null)
  const steps = [{ tContact: 0.04 }, { tContact: 1.4 }, { tContact: 2.0 }, { tContact: 3 }]
  const z = ordneZu(steps, referenzKontakte(e, 'L'))
  assert.equal(z.paare.length, 2)
  assert.equal(z.uebersehen, 1)
  assert.equal(z.zusaetzlich, 2)
})

test('Echte KYDON-Laufkette ist über die Brücke erreichbar', async () => {
  const g = await ladeBruecke('bruecke-gang.ts')
  assert.equal(typeof g.analyzeGait, 'function')
  assert.equal(typeof g.gaitReport, 'function')
  assert.equal(typeof g.gaitView, 'function')
  assert.ok(g.GAIT_MIN_FPS.contact >= 100)
})
