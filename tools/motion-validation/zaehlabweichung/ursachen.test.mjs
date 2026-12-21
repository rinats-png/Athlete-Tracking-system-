/**
 * Prüffall: Ursachen der Zählabweichungen (R13, Betreiberentscheidung vom 21.12., Abschnitt 8).
 *
 * Hält fest, welche Änderung des Zählers (Vorverarbeitung, Zyklus-Ruhe, Teilwiederholungsschutz,
 * Bildzeitstempel) welchen Fall verändert hat. Die Belege stehen in `belege.json` (neutrale Kennungen,
 * keine Namen, Prüfsummen der Eingabedateien).
 *
 *   node --test tools/motion-validation/zaehlabweichung/ursachen.test.mjs
 *
 * Teil A läuft ohne Datenzugriff. Teil B liest die lokalen Ergebnisdateien nur, wenn sie vorhanden sind
 * und ihre SHA-256-Prüfsumme in `belege.json` übereinstimmt; sonst wird der Prüfschritt mit Begründung
 * übersprungen. Eine vorhandene Datei mit abweichender Prüfsumme ist ein Fehler, kein Überspringen.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = path.dirname(fileURLToPath(import.meta.url))
const belege = JSON.parse(readFileSync(path.join(hier, 'belege.json'), 'utf8'))
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const STATUS = ['belegt', 'widerlegt', 'offen']
/** Welcher Versuch welchen Fall erklärt (Schalter im Prüfstand, siehe zaehlabweichungen.md). */
const ERWARTET = { F1: ['V1'], F2: ['V2', 'V4'], F3: ['V2'], F4: ['V2'], F5: ['V2'] }

const fall = (id) => belege.faelle.find((f) => f.id === id)
const sha256 = (datei) => createHash('sha256').update(readFileSync(datei)).digest('hex')
const romDegs = (ergebnis) => {
  const regel = ergebnis.auswertung.regeln.find((r) => r.regel === 'deadlift')
  return regel.summary.reps.map((r) => r.romDeg)
}

test('A: Belege haben die erwartete Struktur', () => {
  assert.equal(belege.format, 'kydon.zaehlabweichung.belege.v1')
  assert.deepEqual(belege.faelle.map((f) => f.id), ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'])
  for (const f of belege.faelle) assert.ok(STATUS.includes(f.ursache.status), `${f.id}: unbekannter Status`)
  for (const f of belege.faelle.filter((x) => x.dateiname)) {
    assert.match(f.dateiname, /^[0-9a-f]{64}\.json$/, `${f.id}: Dateiname ist keine Hash-Kennung`)
  }
})

test('A: Jede belegte Ursache verweist auf Versuche, und jeder Verweis existiert', () => {
  const ids = new Set(belege.versuche.map((v) => v.id))
  for (const f of belege.faelle.filter((x) => ['F1', 'F2', 'F3', 'F4', 'F5'].includes(x.id))) {
    assert.equal(f.ursache.status, 'belegt', `${f.id} muss belegt sein`)
    assert.ok(f.versuche.length > 0, `${f.id}: kein Versuch angegeben`)
    for (const v of f.versuche) assert.ok(ids.has(v), `${f.id}: Versuch ${v} fehlt`)
  }
})

test('A: Zuordnung Fall → Versuch entspricht dem Befund', () => {
  for (const [id, versuche] of Object.entries(ERWARTET)) assert.deepEqual(fall(id).versuche, versuche, id)
})

test('A: Zyklus-Ruhe-Entscheidung von F1 folgt den dokumentierten Schwellen', () => {
  const k = belege.kriterien_zyklusruhe
  const { umfang, quellensprung, mindestumfang } = fall('F1').metriken.zyklusruhe_eingabe
  const knapp = umfang < k.umfang_faktor * mindestumfang
  const sprungSchwelle = Math.min(k.quellensprung_grad, k.quellensprung_anteil * umfang)
  const unruhig = quellensprung >= sprungSchwelle
  assert.equal(knapp && unruhig, true, 'F1 muss als knapp und unruhig gelten')
  assert.equal(fall('F1').nachher.ergebnis[0].ablehnung, 'unstable')
})

test('A: Gesamtfeld der Zählstände ist konsistent mit dem Ausgangsstand', () => {
  const z = belege.zaehlstaende_modellvergleich
  assert.equal(z.mediapipe_lite_131.S0, 103)
  assert.equal(z.mediapipe_lite_131.S4, 102)
  assert.equal(z.movenet_thunder_61.S0, 43)
  assert.equal(z.movenet_lightning_61.S0, 40)
  const v5 = belege.versuche.find((v) => v.id === 'V5')
  assert.match(v5.ergebnis, /reproduziert S0/i)
})

test('B: Eingabedateien stimmen mit den Prüfsummen überein (nur wenn lokal vorhanden)', (t) => {
  for (const f of belege.faelle.filter((x) => x.dateiname)) {
    const datei = path.join(DATEN, f.verzeichnis, f.dateiname)
    if (!existsSync(datei)) {
      t.diagnostic(`${f.id}: übersprungen, Datei nicht vorhanden (${f.verzeichnis}); Ursache nicht neu prüfbar`)
      continue
    }
    assert.equal(sha256(datei), f.eingabe_sha256, `${f.id}: Prüfsumme weicht ab`)
  }
})

test('B: Gesicherte Ergebnisse (Stand 1.0.0) liefern die dokumentierten Umfänge', (t) => {
  for (const id of ['F3', 'F4', 'F5']) {
    const f = fall(id)
    const datei = path.join(DATEN, f.verzeichnis, f.dateiname)
    if (!existsSync(datei)) {
      t.diagnostic(`${id}: übersprungen, gesicherte Ergebnisdatei fehlt`)
      continue
    }
    const d = JSON.parse(readFileSync(datei, 'utf8'))
    assert.equal(d.ergebnis.auswertung.algo, '1.0.0', `${id}: Stand der Sicherung`)
    assert.deepEqual(romDegs(d.ergebnis), f.vorher.ergebnis.filter((e) => e.romDeg != null).map((e) => e.romDeg), id)
  }
})

test('B: Aktuelles Ergebnis von F3 zählt nicht mehr (Stand 1.3.0)', (t) => {
  const f = fall('F3')
  const datei = path.join(DATEN, f.verzeichnis_aktuell, f.dateiname_aktuell)
  if (!existsSync(datei)) {
    t.diagnostic('F3 aktuell: übersprungen, Ergebnisdatei nicht vorhanden')
    return
  }
  assert.equal(sha256(datei), f.eingabe_sha256_aktuell, 'F3 aktuell: Prüfsumme weicht ab')
  const d = JSON.parse(readFileSync(datei, 'utf8'))
  assert.equal(d.ergebnis.auswertung.algo, '1.3.0')
  assert.deepEqual(romDegs(d.ergebnis), [])
})
