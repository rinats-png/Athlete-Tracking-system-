/**
 * Prüffälle für den Mehrfach-Prüfsatz (R13.20-V):
 *   npm run motion:mehrfach:pruefen
 * Reine Funktionen (Plan, Kennzahlen, Schnittstelle, Sperren) ohne Daten;
 * die Rezepttests laufen nur, wenn die vorbereiteten Daten vorhanden sind.
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { planDauer, quellZeit, schrittAnfaenge, zeitImPlan } from './abspielen.mjs'
import { baselines, bericht, bootstrapPersonen, negativKennzahlen, positivKennzahlen, wilson } from './kennzahlen.mjs'
import { werteFallAus } from './index.mjs'
import { ladeSatz, pruefsatz, QUELLE_M, synth } from './pruefsatz.mjs'
import { ladeVariante } from './variante.mjs'

test('Plan: Dauer, Quellzeit, Rückwärts und Halten', () => {
  const plan = [{ art: 'halten', bei: 2, dauer: 1 }, { art: 'abschnitt', von: 2, bis: 4, faktor: 0.5 }, { art: 'rueckwaerts', von: 4, bis: 5 }, { art: 'halten', bei: 5, dauer: 2 }]
  assert.equal(planDauer(plan), 1 + 1 + 1 + 2)
  assert.equal(quellZeit(plan, 0.5), 2)
  assert.equal(quellZeit(plan, 1.5), 3) // halbe Zeit, doppelte Geschwindigkeit
  assert.equal(quellZeit(plan, 2.25), 4.75) // rückwärts von 5
  assert.equal(quellZeit(plan, 4), 5)
  assert.deepEqual(schrittAnfaenge(plan), [0, 1, 2, 3])
  assert.equal(zeitImPlan(plan, 3), 1.5)
  assert.equal(zeitImPlan(plan, 4.5), null) // nur rückwärts gespielt → keine Marke
})

test('Plan: eine Marke an einer Pause gehört als Beginn hinter, als Ende vor die Pause', () => {
  const plan = [{ art: 'abschnitt', von: 0, bis: 2 }, { art: 'halten', bei: 2, dauer: 5 }, { art: 'abschnitt', von: 2, bis: 4 }]
  assert.equal(zeitImPlan(plan, 2, 'ende'), 2)
  assert.equal(zeitImPlan(plan, 2, 'beginn'), 7)
})

test('Wilson-Intervall: 0 von 10 und 10 von 10', () => {
  assert.deepEqual(wilson(0, 10), { unten: 0, oben: 0.278 })
  assert.deepEqual(wilson(10, 10), { unten: 0.722, oben: 1 })
  assert.equal(wilson(0, 0), null)
})

const fall = (o) => ({ quelle: 'X', herkunft: 'real', klasse: 'positiv', regelArt: 'eigen', kategorie: 'satz', gruppe: 'entwicklung', person: 'P1', uebung: 'u', perspektive: 'seite_rechts', wahr: 10, erkannt: 10, korrekt: 10, doppelt: 0, teilwdh: 0, teilwdhMarkiert: 0, abgelehnt: null, dauerS: 30, zeiten: [], ...o })

test('Positive Kennzahlen: exakt, MAE, Über-/Unterzählung, P/R/F1, Ablehnung getrennt', () => {
  const fs = [fall({}), fall({ person: 'P2', erkannt: 11, korrekt: 10 }), fall({ person: 'P3', erkannt: 8, korrekt: 8 }), fall({ person: 'P4', erkannt: 0, korrekt: 0, abgelehnt: 'view' })]
  const k = positivKennzahlen(fs)
  assert.equal(k.saetze, 4)
  assert.equal(k.abgelehnt.n, 1)
  assert.equal(k.auswertbar, 3)
  assert.equal(k.exakt.n, 1)
  assert.equal(k.maeZaehlung, 1)
  assert.equal(k.ueberzaehlt, 0.333)
  assert.equal(k.unterzaehlt, 0.333)
  assert.equal(k.wahr, 30)
  assert.equal(k.korrekt, 28)
  assert.equal(k.praezision, 0.966)
  assert.equal(k.trefferquote, 0.933)
  assert.equal(k.exaktAlle, 0.25)
})

test('Gleiche Zahl ist nicht exakt, wenn eine Zählung nicht zugeordnet ist', () => {
  const k = positivKennzahlen([fall({ erkannt: 10, korrekt: 9 })])
  assert.equal(k.exakt.n, 0)
  assert.equal(k.maeZaehlung, 0)
})

test('Negative Kennzahlen: Fehlzählrate je Fall und je Minute', () => {
  const fs = [fall({ klasse: 'negativ', wahr: 0, erkannt: 0, korrekt: 0, dauerS: 60 }), fall({ klasse: 'negativ', person: 'P2', wahr: 0, erkannt: 3, korrekt: 0, dauerS: 60 })]
  const n = negativKennzahlen(fs)
  assert.equal(n.fehlzaehlrate, 0.5)
  assert.equal(n.zaehlungen, 3)
  assert.equal(n.jeMinute, 1.5)
})

test('Bootstrap nach Person: fester Keim, gleiches Ergebnis; eine Person → keins', () => {
  const fs = [fall({}), fall({ person: 'P2', erkannt: 9, korrekt: 9 }), fall({ person: 'P3' }), fall({ person: 'P4', erkannt: 12, korrekt: 10 })]
  const f = (x) => x.filter((y) => y.erkannt === y.wahr).length / x.length
  assert.deepEqual(bootstrapPersonen(fs, f), bootstrapPersonen(fs, f))
  assert.equal(bootstrapPersonen([fall({})], f), null)
})

test('Vergleichsgrößen: Median nur aus den Trainingsfällen', () => {
  const b = baselines([fall({ wahr: 5 }), fall({ wahr: 7 })], [fall({ wahr: 7 }), fall({ wahr: 7 }), fall({ wahr: 3 })])
  assert.equal(b.medianTraining.vorhersage, 7)
  assert.equal(b.medianTraining.exakt, 0.5)
  assert.equal(b.konstant1.maeZaehlung, 5)
})

test('Bericht: Herkunft getrennt, verwandte Regeln nie in der Fehlzählrate', () => {
  const b = bericht([fall({}), fall({ herkunft: 'synthetisch', person: 'k1' }), fall({ klasse: 'negativ', regelArt: 'fremd', wahr: 0, erkannt: 0, korrekt: 0 }), fall({ klasse: 'verwandt', regelArt: 'verwandt', erkannt: 10, korrekt: 0 })], { bootstrap: false })
  assert.deepEqual(Object.keys(b.positiv).sort(), ['real', 'synthetisch'])
  assert.equal(b.negativ.real.gesamt.faelle, 1)
  assert.equal(b.negativ.real.gesamt.fehlzaehlrate, 0)
  assert.equal(b.verwandt.real.gesamt.quote, 1)
})

test('Schnittstelle: Variante als Modul, Wertungsfenster, Zeitfehler je Zuordnung', async () => {
  const { vergleicheZaehlung } = await synth()
  const v = await ladeVariante({ name: 'fest', zaehle: () => ({ ereignisse: [0.5, 2.9, 5.0, 9.5], wdh: [{ startT: 0, turnT: 0.4, endT: 0.5 }, { startT: 2.1, turnT: 2.5, endT: 2.9 }, { startT: 4.1, turnT: 4.5, endT: 5.0 }, { startT: 9, turnT: 9.2, endT: 9.5 }] }) })
  const a = { bilder: [{ t: 0, punkte: null }, { t: 10, punkte: null }], seitenverhaeltnis: 0.5625, markiert: [{ start: 2, tief: 2.5, ende: 3, vollstaendig: true }, { start: 4, tief: 4.5, ende: 5, vollstaendig: true }], abschnitte: [], fenster: { von: 1, bis: 8 } }
  const e = werteFallAus(fall({ id: 't' }), a, v, vergleicheZaehlung)
  assert.equal(e.erkannt, 2) // 0,5 s und 9,5 s liegen außerhalb des Fensters
  assert.equal(e.korrekt, 2)
  assert.equal(e.wahr, 2)
  assert.ok(Math.abs(e.zeiten[0].beginn - 0.1) < 1e-9)
  assert.ok(Math.abs(e.zeiten[0].zaehlung + 0.1) < 1e-9)
})

test('Variante ohne zaehle() wird abgewiesen', async () => {
  await assert.rejects(() => ladeVariante({ name: 'kaputt' }), /zaehle/)
})

test('Sperre: Testgruppen werden weder geplant noch geladen', async () => {
  await assert.rejects(() => pruefsatz({ gruppen: ['test'] }), /Testgruppe/)
  assert.throws(() => ladeSatz('M', 'S01_P001'), /gesperrt/)
  assert.throws(() => ladeSatz('F', 'F05_m01k'), /gesperrt/)
})

test('Synthetische Rezepte: feste Gruppen, eindeutige Kennungen, Negative ohne wahre Wdh.', async () => {
  const s = await synth()
  const r = s.synthRezepte()
  assert.equal(new Set(r.map((x) => x.id)).size, r.length)
  assert.ok(r.filter((x) => x.gruppe === 'test').length >= r.length / 5 - 1)
  const neg = r.find((x) => x.kategorie === 'stoerung')
  assert.equal(s.erzeugeSynth(neg).markiert.length, 0)
})

test('Rezepte M: wahre Zahl, Herkunft und Testsperre', { skip: !existsSync(QUELLE_M) && 'Daten M nicht vorbereitet' }, async () => {
  const fs = await pruefsatz({ quellen: ['M'] })
  assert.ok(fs.length > 0)
  assert.ok(fs.every((f) => !['S01', 'S06', 'S08'].includes(f.person)))
  for (const f of fs.filter((x) => x.kategorie === 'satz')) assert.ok(f.wahr === 13 || f.wahr === 14, `${f.id}: ${f.wahr}`)
  for (const f of fs.filter((x) => x.klasse === 'negativ')) assert.equal(f.wahr, 0)
  assert.ok(fs.filter((f) => f.kategorie === 'satz_roh').every((f) => f.herkunft === 'real' && f.fenster))
  assert.ok(fs.filter((f) => f.herkunft === 'real_veraendert').every((f) => f.veraenderung.length > 0))
})
