/**
 * R13.20-K · Prüffälle der Prüfstand-Varianten (node --test).
 *
 *   node --test tools/motion-validation/varianten/varianten.test.mjs
 *
 * Ohne Daten unter $KYDON_DATEN laufen nur die synthetischen Fälle; die
 * datenabhängigen werden übersprungen (nicht als bestanden gezählt).
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { ladeKern } from './bruecke.mjs'
import { DATEN, entwicklungsvideos, mSaetze } from './daten.mjs'
import { mcnemarExakt, wilson } from './statistik.mjs'
import { FEST, ereignisse, verfahrensName } from './verfahren.mjs'
import { appEntscheid, satzErgebnis, zyklenAus } from './zyklen.mjs'

const k = await ladeKern('synthetik.ts')
const faelle = k.eigeneFaelle('klein')
const mitDaten = existsSync(`${DATEN}/_manifeste/mydeadlift.json`)

test('Seitenwahl «fest» ist bitgleich zur App (stepCounter) — eigene Prüffälle', () => {
  for (const f of faelle) {
    const b = k.bilderVon(f.x.a)
    const app = k.zaehle(b, f.regel, f.x.a.seitenverhaeltnis)
    const mitSchritt = k.zaehle(b, f.regel, f.x.a.seitenverhaeltnis, { winkel: true })
    const appSeite = k.zaehleMitAppSeite(b, f.regel, f.x.a.seitenverhaeltnis)
    assert.deepEqual(mitSchritt.ereignisse, app.ereignisse, f.id)
    assert.equal(appSeite.length, app.wdh.length, f.id)
  }
})

test('Nachentscheid aus dem Zyklus-Datensatz = Entscheidung der App (deadlift, front_squat, back_squat)', () => {
  let n = 0
  for (const f of faelle) {
    const b = k.bilderVon(f.x.a)
    for (const regel of ['deadlift', 'front_squat', 'back_squat']) {
      const app = k.zaehle(b, regel, f.x.a.seitenverhaeltnis)
      const z = zyklenAus(k, b, f.x.a.seitenverhaeltnis, regel)
      const ev = z.zyklen.filter((c) => appEntscheid(k, regel, c).zaehlt).map((c) => c.zaehlT)
      assert.deepEqual(ev, app.ereignisse, `${f.id} ${regel}`)
      // Verfahren «fest» ohne Schutz ist derselbe Entscheid.
      assert.deepEqual(ereignisse(k, { regel, zyklen: z.zyklen, ersteMitPunkten: z.ersteMitPunkten }, FEST), app.ereignisse)
      n++
    }
  }
  assert.ok(n > 0)
})

test('Fehlzählschutz romRel 0,5 im Nachentscheid = Teilwiederholungsschutz der App (R13.22-T)', () => {
  let n = 0
  let verworfen = 0
  for (const f of faelle) {
    const b = k.bilderVon(f.x.a)
    for (const regel of new Set([f.regel, 'deadlift', 'front_squat', 'back_squat'])) {
      // Die App zählt mit dem Schutz (partialShare 0,5), der Kern sonst ohne und der Nachentscheid wendet ihn an.
      const app = k.zaehle(b, regel, f.x.a.seitenverhaeltnis, { partialShare: 0.5 })
      const z = zyklenAus(k, b, f.x.a.seitenverhaeltnis, regel)
      const nach = ereignisse(k, { regel, zyklen: z.zyklen, ersteMitPunkten: z.ersteMitPunkten }, { grenze: { art: 'fest' }, schutz: { romRel: 0.5 } })
      assert.deepEqual(nach, app.ereignisse, `${f.id} ${regel}`)
      verworfen += app.verworfen.filter((c) => c.assessment.reason === 'partialRep').length
      n++
    }
  }
  assert.ok(n > 0)
  // Der Vergleich ist nicht leer: mindestens ein Zyklus wurde als Teilwiederholung verworfen.
  assert.ok(verworfen > 0, 'keine Teilwiederholung im Prüfsatz verworfen')
})

test('Modellpatches sind nach dem Lauf zurückgesetzt', () => {
  const vorher = JSON.stringify(k.MOTION_MODELS.deadlift)
  const f = faelle.find((x) => x.regel === 'deadlift')
  zyklenAus(k, k.bilderVon(f.x.a), f.x.a.seitenverhaeltnis, 'deadlift')
  assert.equal(JSON.stringify(k.MOTION_MODELS.deadlift), vorher)
})

test('Seitenwechsel in Ruhe: der Produktzähler («fest», Zyklus-Ruhe R13.22-S) erzeugt kaum Scheinwiederholungen', () => {
  // Vor R13.22-S: 8 Scheinzählungen in 6 Fällen mit je 2 wahren Wiederholungen (docs/r13/r13-20-erkennung.md §3).
  // Seitdem verwirft der Zähler knappe, unruhige Zyklen («nicht bewertbar: Messung unruhig», `src/domain/cycleStability.ts`).
  // Gezählt wird nach Zeit (`vergleicheZaehlung`), nicht nach Anzahl: eine Scheinzählung neben einer verworfenen
  // echten Wiederholung zählt als falsch positiv UND übersehen. «stabil» ist eine Prüfstand-Variante der Seitenwahl, nicht der Produktzähler.
  let fp = 0
  for (const f of faelle.filter((x) => x.gruppe === 'seitenwechsel_ruhe')) {
    const b = k.bilderVon(f.x.a)
    const marken = f.x.a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig }))
    const l = k.zaehle(b, f.regel, f.x.a.seitenverhaeltnis, { seite: 'fest' })
    const c = k.vergleicheZaehlung(marken, l.ereignisse, {})
    assert.ok(c.falschPositiv <= 1, `${f.id}: ${c.falschPositiv} Scheinwiederholungen`)
    fp += c.falschPositiv
  }
  // Bekannter Rest: ein Zyklus knapp über dem doppelten Mindestumfang (Ausfallschritt) bleibt Schein; kein Schwellwert wird dafür verschoben.
  assert.ok(fp <= 1, `${fp} Scheinwiederholungen in der Gruppe (vorher 8)`)
})

test('Schnelle Wiederholungen (Tempo 0,45): Umfangsschutz verliert keine, pauschale Mindestdauer 0,5 s schon', () => {
  let verlorenMitDauer = 0
  for (const f of faelle.filter((x) => x.gruppe === 'schnell')) {
    const b = k.bilderVon(f.x.a)
    const z = zyklenAus(k, b, f.x.a.seitenverhaeltnis, f.regel)
    const u = { regel: f.regel, zyklen: z.zyklen, ersteMitPunkten: z.ersteMitPunkten }
    const basis = ereignisse(k, u, FEST).length
    // Richtig gezählte Wiederholungen bleiben (Scheinzählungen dürfen wegfallen).
    const e = { intervalle: f.x.a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig })), wahr: 0 }
    assert.equal(satzErgebnis(k, e, ereignisse(k, u, { grenze: { art: 'fest' }, schutz: { romRel: 0.6 } })).korrekt, satzErgebnis(k, e, ereignisse(k, u, FEST)).korrekt, f.id)
    verlorenMitDauer += basis - ereignisse(k, u, { grenze: { art: 'fest' }, schutz: { dmin: 0.5 } }).length
  }
  // Kettlebell-Schwünge dauern bei hohem Tempo 0,36–0,44 s: eine feste Mindestdauer von 0,5 s löscht sie.
  assert.ok(verlorenMitDauer > 0)
})

test('Testgruppen gesperrt', { skip: !mitDaten && 'keine Daten' }, () => {
  assert.throws(() => mSaetze('test'), /gesperrt/)
  const vs = entwicklungsvideos()
  assert.equal(vs.filter((v) => v.person === 'S04' || v.person === 'S07').length, 0)
  assert.equal(vs.length, 131)
})

test('Statistik: Wilson und McNemar', () => {
  const w = wilson(103, 131)
  assert.equal(w.lo, 0.708)
  assert.equal(w.hi, 0.848)
  assert.ok(Math.abs(mcnemarExakt(4, 21).p - 0.0009) < 0.0002)
  assert.equal(mcnemarExakt(0, 0).p, 1)
})

test('Verfahrensname', () => {
  assert.equal(verfahrensName(FEST), 'fest')
  assert.equal(verfahrensName({ grenze: { art: 'kombination', hk: 0.1, tr: 40 }, schutz: { sprungMax: 90 } }), 'komb(hk=0.1,tr=40) | sprungMax=90')
})
