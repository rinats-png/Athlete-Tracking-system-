// Prüffälle der vorläufigen Arbeitswerte (Mindestablesungen, Drosselungsfaktor, Thermalstufe).
//
//   node --test scripts/pixel/pruefung/arbeitswerte.test.mjs
//
// Rein: keine Geräte, kein Browser. Geprüft werden Standardwerte, Umgebungswerte, Ablehnung ungültiger
// Werte, die Wirkung auf die Drosselungsauswertung und die Sichtbarkeit im Bericht.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARBEITSWERTE_STANDARD, arbeitswerteText, ladeArbeitswerte } from '../lib/arbeitswerte.mjs'
import * as B from '../lib/bericht.mjs'

// Proben: Bildrate je Sekunde, 60 s Einlauf, danach gleichmäßig. `fallNachDrittel` senkt die Rate im letzten Drittel.
function proben({ n = 40, fpsStart = 30, fallAufRate = null, thermal = 0 } = {}) {
  const out = []
  for (let i = 0; i < n; i++) {
    const t = 60 + i * 5
    const spaet = i >= Math.floor((n * 2) / 3)
    const fps = fallAufRate != null && spaet ? fallAufRate : fpsStart
    out.push({ t, fps, thermal })
  }
  return out
}

test('Standardwerte ohne Umgebungsvariablen, Herkunft «Standard»', () => {
  const aw = ladeArbeitswerte({})
  assert.deepEqual(aw.werte, { mindestAblesungen: 6, drosselungFaktor: 0.8, thermalStufe: 2 })
  assert.deepEqual(aw.quelle, { mindestAblesungen: 'standard', drosselungFaktor: 'standard', thermalStufe: 'standard' })
  assert.deepEqual(ARBEITSWERTE_STANDARD, { mindestAblesungen: 6, drosselungFaktor: 0.8, thermalStufe: 2 })
})

test('Umgebungswerte überschreiben den Standard, Komma und Punkt sind beide gültig', () => {
  const aw = ladeArbeitswerte({ KYDON_PIXEL_MINDESTABLESUNGEN: '4', KYDON_PIXEL_DROSSELUNGSFAKTOR: '0,75', KYDON_PIXEL_THERMALSTUFE: '3' })
  assert.deepEqual(aw.werte, { mindestAblesungen: 4, drosselungFaktor: 0.75, thermalStufe: 3 })
  assert.equal(aw.quelle.drosselungFaktor, 'umgebung')
  const punkt = ladeArbeitswerte({ KYDON_PIXEL_DROSSELUNGSFAKTOR: '0.9' })
  assert.equal(punkt.werte.drosselungFaktor, 0.9)
})

test('Leere Umgebungsvariable zählt als nicht gesetzt', () => {
  const aw = ladeArbeitswerte({ KYDON_PIXEL_THERMALSTUFE: '   ' })
  assert.equal(aw.werte.thermalStufe, 2)
  assert.equal(aw.quelle.thermalStufe, 'standard')
})

test('Ungültige Werte brechen klar ab, sie werden nicht still ersetzt', () => {
  assert.throws(() => ladeArbeitswerte({ KYDON_PIXEL_THERMALSTUFE: '9' }), /KYDON_PIXEL_THERMALSTUFE=«9» ist ungültig/)
  assert.throws(() => ladeArbeitswerte({ KYDON_PIXEL_MINDESTABLESUNGEN: '2.5' }), /ganze Zahl/)
  assert.throws(() => ladeArbeitswerte({ KYDON_PIXEL_MINDESTABLESUNGEN: '0' }), /ungültig/)
  assert.throws(() => ladeArbeitswerte({ KYDON_PIXEL_DROSSELUNGSFAKTOR: '1' }), /ungültig/)
  assert.throws(() => ladeArbeitswerte({ KYDON_PIXEL_DROSSELUNGSFAKTOR: 'abc' }), /ungültig/)
})

test('Mindestablesungen wirken: mit 6 nicht bewertbar, mit 4 bewertbar', () => {
  const wenige = proben({ n: 5 }) // 5 Proben nach Einlauf
  const std = B.drosselungAus(wenige, 60, ladeArbeitswerte({}))
  assert.equal(std.anzeichen, 'nicht bewertbar')
  assert.match(std.grund, /von mindestens 6/)
  const klein = B.drosselungAus(wenige, 60, ladeArbeitswerte({ KYDON_PIXEL_MINDESTABLESUNGEN: '4' }))
  assert.notEqual(klein.anzeichen, 'nicht bewertbar')
  assert.match(klein.grund, /Faktor 0\.8/)
})

test('Drosselungsfaktor wirkt: Abfall auf 0,7 gilt bei 0,8 als Abfall, bei 0,6 nicht', () => {
  const abfall = proben({ fallAufRate: 21 }) // 21/30 = 0,70
  const streng = B.drosselungAus(abfall, 60, ladeArbeitswerte({}))
  assert.match(streng.anzeichen, /Abfall/)
  const lax = B.drosselungAus(abfall, 60, ladeArbeitswerte({ KYDON_PIXEL_DROSSELUNGSFAKTOR: '0.6' }))
  assert.equal(lax.anzeichen, 'kein Abfall erkennbar')
})

test('Thermalstufe wirkt: gleicher Abfall, Temperaturstatus 3', () => {
  const abfall = proben({ fallAufRate: 21, thermal: 3 })
  const std = B.drosselungAus(abfall, 60, ladeArbeitswerte({}))
  assert.match(std.anzeichen, /wahrscheinlich/)
  const hoch = B.drosselungAus(abfall, 60, ladeArbeitswerte({ KYDON_PIXEL_THERMALSTUFE: '4' }))
  assert.match(hoch.anzeichen, /Ursache offen/)
})

test('Ergebnis trägt die verwendeten Werte und ihre Herkunft', () => {
  const r = B.drosselungAus(proben({ fallAufRate: 21 }), 60, ladeArbeitswerte({ KYDON_PIXEL_THERMALSTUFE: '1' }))
  assert.deepEqual(r.arbeitswerte.werte, { mindestAblesungen: 6, drosselungFaktor: 0.8, thermalStufe: 1 })
  assert.equal(r.arbeitswerte.quelle.thermalStufe, 'umgebung')
})

test('Bericht zeigt die Arbeitswerte mit Herkunft', () => {
  const zusatz = { drosselung: B.drosselungAus(proben({ fallAufRate: 21 }), 60, ladeArbeitswerte({ KYDON_PIXEL_MINDESTABLESUNGEN: '8' })) }
  const m = B.messwerteAus({ abschnitte: { dauerlauf: { zusatz } } })
  const zeilen = m.filter((x) => x.abschnitt === 'arbeitswerte')
  assert.equal(zeilen.length, 3)
  const mind = zeilen.find((x) => x.kennzahl === 'mindestablesungen')
  assert.equal(mind.wert, 8)
  assert.match(mind.hinweis, /vorläufig; Herkunft: umgebung/)
  assert.equal(zeilen.find((x) => x.kennzahl === 'drosselungsfaktor').wert, 0.8)
})

test('Zusammenfassung als Text nennt Werte und Herkunft', () => {
  const t = arbeitswerteText(ladeArbeitswerte({ KYDON_PIXEL_DROSSELUNGSFAKTOR: '0.85' }))
  assert.match(t, /Drosselungsfaktor 0\.85 \(Umgebung\)/)
  assert.match(t, /Mindestablesungen 6 \(Standard\)/)
})
