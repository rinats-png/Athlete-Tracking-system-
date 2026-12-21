/**
 * Prüffälle für das Messverfahren. Nur synthetische Fälle, keine Datenzugriffe.
 * Ausführung: node --test tools/motion-validation/messverfahren/
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  abdeckung,
  ausschlussgruende,
  berichtBauen,
  ergebnisseJeUebungUndAnsicht,
  nachGruppe,
  pruefeFall,
  stichprobenBedarf,
  wiederholungsFehler,
  wilsonIntervall,
  zaehlabweichung,
  FORMAT,
} from './messverfahren.mjs'

/** Zehn synthetische Fälle mit von Hand berechneten Erwartungen (siehe Tests unten). */
const FAELLE = [
  { id: 'c1', uebung: 'K', ansicht: 'seitlich', ergebnis: 'gezaehlt', wahr: 5, gemessen: 5 },
  { id: 'c2', uebung: 'K', ansicht: 'seitlich', ergebnis: 'gezaehlt', wahr: 5, gemessen: 6 },
  { id: 'c3', uebung: 'K', ansicht: 'vorn', ergebnis: 'unsicher', wahr: 4, gemessen: 2 },
  { id: 'c4', uebung: 'K', ansicht: 'vorn', ergebnis: 'gezaehlt', wahr: 3, gemessen: 3 },
  { id: 'c5', uebung: 'K', ansicht: 'vorn', ergebnis: 'abgelehnt', wahr: 6, grund: 'Ansicht nicht unterstützt' },
  { id: 'c6', uebung: 'K', ansicht: 'seitlich', ergebnis: 'ausgeschlossen', wahr: null, grund: 'Video defekt' },
  { id: 'c7', uebung: 'K', ansicht: 'seitlich', ergebnis: 'ausgeschlossen', wahr: null, grund: 'Video defekt' },
  { id: 'c8', uebung: 'T', ansicht: 'seitlich', ergebnis: 'gezaehlt', wahr: 2, gemessen: 0 },
  { id: 'c9', uebung: 'T', ansicht: 'seitlich', ergebnis: 'gezaehlt', wahr: 0, gemessen: 1 },
  { id: 'c10', uebung: 'T', ansicht: 'vorn', ergebnis: 'abgelehnt', wahr: null, grund: 'Verdeckung' },
]

// ---------------------------------------------------------------------------
// Fallbezogene Größen
// ---------------------------------------------------------------------------

test('exakte Zählung und Zählabweichung je Fall', () => {
  assert.equal(zaehlabweichung({ ergebnis: 'gezaehlt', wahr: 4, gemessen: 4 }), 0)
  assert.equal(zaehlabweichung({ ergebnis: 'gezaehlt', wahr: 4, gemessen: 7 }), 3)
  assert.equal(zaehlabweichung({ ergebnis: 'unsicher', wahr: 4, gemessen: 2 }), -2)
  assert.equal(zaehlabweichung({ ergebnis: 'abgelehnt', wahr: 4, grund: 'x' }), null)
})

test('Überzählung und Unterzählung als Wiederholungsfehler je Fall', () => {
  // 5 wahr, 3 gemessen: 3 zugeordnet, 2 nicht erkannt, 0 falsch positiv.
  assert.deepEqual(wiederholungsFehler({ ergebnis: 'gezaehlt', wahr: 5, gemessen: 3 }), { zugeordnet: 3, falschPositiv: 0, nichtErkannt: 2 })
  // 2 wahr, 5 gemessen: 2 zugeordnet, 3 falsch positiv.
  assert.deepEqual(wiederholungsFehler({ ergebnis: 'gezaehlt', wahr: 2, gemessen: 5 }), { zugeordnet: 2, falschPositiv: 3, nichtErkannt: 0 })
  // Negativbeispiel: 0 wahr, 1 gemessen → eine falsch positive Wiederholung.
  assert.deepEqual(wiederholungsFehler({ ergebnis: 'gezaehlt', wahr: 0, gemessen: 1 }), { zugeordnet: 0, falschPositiv: 1, nichtErkannt: 0 })
  // Zuordnung durch Ereignisabgleich überschreibt das Minimum.
  assert.deepEqual(wiederholungsFehler({ ergebnis: 'gezaehlt', wahr: 4, gemessen: 4, zugeordnet: 2 }), { zugeordnet: 2, falschPositiv: 2, nichtErkannt: 2 })
  assert.equal(wiederholungsFehler({ ergebnis: 'abgelehnt', wahr: 4, grund: 'x' }), null)
})

test('Eingabeprüfung weist fehlerhafte Fälle ab', () => {
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'irgendwas' }), /unbekanntes ergebnis/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'gezaehlt', wahr: -1, gemessen: 2 }), /wahr/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'gezaehlt', wahr: 2 }), /gemessen/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'ausgeschlossen', wahr: null }), /braucht einen Grund/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'abgelehnt', wahr: 3, grund: '  ' }), /braucht einen Grund/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'abgelehnt', gemessen: 3, grund: 'g' }), /keine Zählung/)
  assert.throws(() => pruefeFall({ id: 'x', uebung: 'K', ansicht: 'vorn', ergebnis: 'gezaehlt', wahr: 2, gemessen: 3, zugeordnet: 3 }), /zugeordnet/)
  assert.throws(() => pruefeFall({ uebung: 'K', ansicht: 'vorn', ergebnis: 'gezaehlt', wahr: 2, gemessen: 3 }), /ohne id/)
})

test('doppelte ids werden abgewiesen', () => {
  const doppelt = [FAELLE[0], { ...FAELLE[0] }]
  assert.throws(() => berichtBauen(doppelt), /doppelte id c1/)
})

// ---------------------------------------------------------------------------
// Statistik
// ---------------------------------------------------------------------------

test('Wilson-Intervall: Randfälle und Mittelwert', () => {
  // 0 von 10: unterer Rand 0, oberer Rand 0,2775 (bekannter Wert für Wilson 95 %).
  const null10 = wilsonIntervall(0, 10)
  assert.equal(null10.untergrenze, 0)
  assert.ok(Math.abs(null10.obergrenze - 0.2775) < 1e-3, `obergrenze ${null10.obergrenze}`)
  // 5 von 10: symmetrisch um 0,5, Breite ca. 0,527.
  const mitte = wilsonIntervall(5, 10)
  assert.ok(Math.abs(mitte.untergrenze - 0.2366) < 1e-3)
  assert.ok(Math.abs(mitte.obergrenze - 0.7634) < 1e-3)
  assert.equal(mitte.quote, 0.5)
  // Ohne Stichprobe kein Intervall.
  assert.equal(wilsonIntervall(0, 0), null)
  assert.throws(() => wilsonIntervall(4, 3), /0 ≤ k ≤ n/)
})

test('Stichprobengröße für Halbbreite (Normalnäherung, p = 0,5 als Vorgabe)', () => {
  assert.equal(stichprobenBedarf({ halbbreite: 0.05 }), 385)
  assert.equal(stichprobenBedarf({ halbbreite: 0.1 }), 97)
  assert.equal(stichprobenBedarf({ halbbreite: 0.05, quote: 0.9 }), 139)
  assert.throws(() => stichprobenBedarf({ halbbreite: 0 }), RangeError)
})

// ---------------------------------------------------------------------------
// Abdeckung und Ausschlüsse
// ---------------------------------------------------------------------------

test('Abdeckung: Eingang, ausgeschlossen, auswertbar, zählend', () => {
  const a = abdeckung(FAELLE)
  assert.equal(a.eingang, 10)
  assert.equal(a.ausgeschlossen, 2)
  assert.equal(a.auswertbar, 8)
  assert.equal(a.zaehlend, 6)
  assert.equal(a.quoteEingang.k, 6)
  assert.equal(a.quoteEingang.n, 10)
  assert.equal(a.quoteEingang.quote, 0.6)
  assert.equal(a.quoteAuswertbar.quote, 0.75)
})

test('Ausschlussgründe mit Anzahl und ids, auch ohne Ausschluss', () => {
  assert.deepEqual(ausschlussgruende(FAELLE), {
    anzahl: 2,
    gruende: [{ grund: 'Video defekt', anzahl: 2, ids: ['c6', 'c7'] }],
  })
  assert.deepEqual(ausschlussgruende([FAELLE[0]]), { anzahl: 0, gruende: [] })
})

// ---------------------------------------------------------------------------
// Bericht
// ---------------------------------------------------------------------------

test('Bericht mit synthetischen Fällen: alle Kennzahlen gegen Handrechnung', () => {
  const b = berichtBauen(FAELLE)
  assert.equal(b.format, FORMAT)
  assert.equal(b.eingang, 10)
  assert.equal(b.ergebnisse.gezaehlt, 5)
  assert.equal(b.ergebnisse.unsicher, 1)
  assert.equal(b.ergebnisse.abgelehnt, 2)
  assert.equal(b.ergebnisse.ausgeschlossen, 2)
  // Abweichungen der 6 zählenden Fälle: 0, +1, -2, 0, -2, +1.
  assert.equal(b.zaehlung.nFaelle, 6)
  assert.equal(b.zaehlung.exakt.k, 2)
  assert.equal(b.zaehlung.innerhalbToleranz.k, 4)
  assert.equal(b.zaehlung.ueberzaehlt.k, 2)
  assert.equal(b.zaehlung.unterzaehlt.k, 2)
  assert.equal(b.zaehlung.mittlereAbsoluteAbweichung, 1)
  // Wiederholungen: wahr 19, zugeordnet 15, falsch positiv 2, nicht erkannt 4.
  assert.deepEqual(b.wiederholungen, {
    wahr: 19,
    zugeordnet: 15,
    falschPositiv: 2,
    nichtErkannt: 4,
    nichtBewertet: 6,
    falschPositivJeFall: 2 / 6,
  })
  assert.equal(b.anteile.unsicher.k, 1)
  assert.equal(b.anteile.unsicher.n, 6)
  assert.equal(b.anteile.abgelehnt.k, 2)
  assert.equal(b.anteile.abgelehnt.n, 8)
  assert.equal(b.ausschluss.anzahl, 2)
  assert.equal(b.stichprobe.bedarfHalbbreite5Prozent, 385)
})

test('Bericht: Toleranz ist Parameter, ±0 entspricht exakt', () => {
  const b = berichtBauen(FAELLE, { toleranz: 0 })
  assert.equal(b.zaehlung.innerhalbToleranz.k, b.zaehlung.exakt.k)
})

test('Bericht: Hinweise bei kleiner Stichprobe und unvollständiger Abdeckung', () => {
  const b = berichtBauen(FAELLE)
  assert.ok(b.hinweise.some((h) => h.includes('Stichprobe klein')))
  assert.ok(b.hinweise.some((h) => h.includes('Abdeckung 6 von 10')))
})

test('Bericht: Konfidenzintervalle stehen bei jeder Quote, auch bei Nenner 0', () => {
  const nur = FAELLE.filter((f) => f.ergebnis === 'ausgeschlossen' || f.ergebnis === 'abgelehnt')
  const b = berichtBauen(nur)
  assert.equal(b.zaehlung.exakt.quote, null)
  assert.equal(b.zaehlung.exakt.konfidenz95, null)
  assert.equal(b.zaehlung.mittlereAbsoluteAbweichung, null)
  assert.equal(b.wiederholungen.falschPositivJeFall, null)
  assert.equal(b.anteile.abgelehnt.quote, 1)
  assert.ok(b.anteile.abgelehnt.konfidenz95.untergrenze > 0)
})

test('Bericht: Abdeckung steht immer im Bericht, Quoten nie ohne Nenner', () => {
  const b = berichtBauen(FAELLE)
  assert.ok(b.abdeckung && b.abdeckung.eingang === 10)
  for (const q of [b.zaehlung.exakt, b.zaehlung.innerhalbToleranz, b.anteile.unsicher, b.anteile.abgelehnt]) {
    assert.equal(typeof q.n, 'number')
    assert.equal(typeof q.k, 'number')
  }
})

test('Bericht ohne Eingang wirft, weil es keine Quote ohne Fälle geben darf', () => {
  assert.throws(() => berichtBauen([]), /keine Eingangsfälle/)
})

test('Bericht ist unveränderlich', () => {
  const b = berichtBauen(FAELLE)
  assert.throws(() => {
    b.eingang = 99
  }, TypeError)
  assert.equal(b.eingang, 10)
})

// ---------------------------------------------------------------------------
// Gruppen
// ---------------------------------------------------------------------------

test('Ergebnisse je Übung: jede Gruppe mit eigener Abdeckung', () => {
  const je = nachGruppe(FAELLE, (f) => f.uebung)
  assert.deepEqual(Object.keys(je), ['K', 'T'])
  assert.equal(je.K.eingang, 7)
  assert.equal(je.K.ausschluss.anzahl, 2)
  assert.equal(je.K.abdeckung.zaehlend, 4)
  assert.equal(je.T.eingang, 3)
  assert.equal(je.T.abdeckung.zaehlend, 2)
  assert.equal(je.T.ausschluss.anzahl, 0)
})

test('Ergebnisse je Kameraperspektive und je Übung × Perspektive', () => {
  const g = ergebnisseJeUebungUndAnsicht(FAELLE)
  assert.equal(g.jeAnsicht.seitlich.eingang, 6)
  assert.equal(g.jeAnsicht.vorn.eingang, 4)
  assert.equal(g.jeAnsicht.vorn.ergebnisse.abgelehnt, 2)
  assert.equal(g.jeUebungUndAnsicht['K | vorn'].eingang, 3)
  assert.equal(g.jeUebungUndAnsicht['K | seitlich'].ausschluss.anzahl, 2)
  assert.equal(g.jeUebungUndAnsicht['T | seitlich'].abdeckung.zaehlend, 2)
  assert.equal(g.jeUebungUndAnsicht['T | vorn'].eingang, 1)
  assert.equal(g.jeUebungUndAnsicht['T | vorn'].abdeckung.zaehlend, 0)
})
