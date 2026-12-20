/**
 * R13.22-N: Prüffälle der zweistufigen Erkennung (Prüfstand).
 *   node --test tools/motion-validation/zweistufig/zweistufig.test.mjs
 * Ohne Rohdaten: synthetische Punktfolgen und die Quelltexte selbst.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeBruecke, lade } from './tabelle.mjs'
import { entscheide, FUSS_GRENZE, trainiere } from './stufe1.mjs'
import { festschreibung } from './auswerten.mjs'

const HIER = path.dirname(fileURLToPath(import.meta.url))
const { mod: bruecke } = await ladeBruecke()

/** 33 Punkte, stehend von der Seite: Schultern 0,3 · Hüften 0,5 · Knie 0,7 · Knöchel 0,9 (Rumpflänge 0,2). */
function pose(hebeLinks = 0, hebeRechts = 0, vis = 0.95) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: vis }))
  const setze = (i, x, y) => (p[i] = { x, y, visibility: vis })
  setze(11, 0.45, 0.3); setze(12, 0.55, 0.3)
  setze(23, 0.46, 0.5); setze(24, 0.54, 0.5)
  setze(25, 0.46, 0.7); setze(26, 0.54, 0.7)
  setze(27, 0.46, 0.9 - hebeLinks); setze(28, 0.54, 0.9 - hebeRechts)
  return p
}
const folge = (f, n = 30) => Array.from({ length: n }, (_, i) => ({ t: i / 10, punkte: f(i, n) }))

test('Merkmale: stehende Person hebt keinen Fuß ab', () => {
  const m = bruecke.fensterMerkmale(folge(() => pose()), 9 / 16, 0, 3)
  assert.ok(m.abhebenP80 != null && m.abhebenP80 < 0.05, `abhebenP80 ${m.abhebenP80}`)
})

test('Merkmale: ein Bein hebt sich anhaltend an (Beinheben) → über der Fuß-Grenze', () => {
  const m = bruecke.fensterMerkmale(folge((i, n) => pose(i > 3 && i < n - 4 ? 0.3 : 0)), 9 / 16, 0, 3)
  assert.ok(m.abhebenP80 > FUSS_GRENZE, `abhebenP80 ${m.abhebenP80}`)
})

test('Merkmale: ein einzelnes Ausreißerbild verändert abhebenP80 nicht', () => {
  const m = bruecke.fensterMerkmale(folge((i) => pose(i === 10 ? 0.4 : 0)), 9 / 16, 0, 3)
  assert.ok(m.abhebenP80 < 0.1 && m.abhebenMax > 1, `P80 ${m.abhebenP80}, Max ${m.abhebenMax}`)
})

test('Stufe 1 «fuss»: verwirft Beinheben, lässt stehende Bewegung durch, für alle drei Familien', () => {
  const modell = trainiere('fuss', [], [])
  for (const regel of ['back_squat', 'front_squat', 'deadlift', 'hip_hinge', 'lunge']) {
    assert.equal(entscheide(modell, regel, { abhebenP80: 0.9, sichtFern: 0.6 }).ok, false, regel)
    assert.equal(entscheide(modell, regel, { abhebenP80: 0.2, sichtFern: 0.6 }).ok, true, regel)
  }
})

test('Stufe 1: Regeln ohne Familie und fehlende Merkmale werden durchgelassen (nur entfernen, wenn belegt)', () => {
  const modell = trainiere('fuss', [], [])
  assert.equal(entscheide(modell, 'overhead_press', { abhebenP80: 3 }).ok, true)
  assert.equal(entscheide(modell, 'back_squat', null).ok, true)
  assert.equal(entscheide(modell, 'back_squat', { abhebenP80: null }).ok, true)
})

test('Direktmodus entfernt nie etwas (gleich dem Zähler der App)', () => {
  const d = trainiere('direkt', [], [])
  for (const m of [{ abhebenP80: 5 }, { kniedifferenz: 90 }, null]) assert.equal(entscheide(d, 'back_squat', m).ok, true)
})

test('Stufe 1 entscheidet nur aus Merkmalen: keine Dateinamen, Labels oder Fallkennungen im Entscheidungscode', () => {
  const q = readFileSync(path.join(HIER, 'stufe1.mjs'), 'utf8').split('\n')
  const von = q.findIndex((z) => z.startsWith('export function entscheide'))
  const code = q.slice(von).join('\n') + readFileSync(path.join(HIER, 'merkmale.ts'), 'utf8')
  for (const verboten of [/\blabel\b/, /\.fall\b/, /\.datei\b/, /\.person\b/, /\.kategorie\b/, /markiert/, /\bwahr\b/])
    assert.doesNotMatch(code, verboten, `Entscheidung darf ${verboten} nicht lesen`)
  assert.equal(entscheide.length, 3, 'entscheide(modell, regel, merkmale)')
})

test('Trainingsdaten der Tabellen enthalten keine Testgruppen', { skip: !existsSync('/home/user/kydon-daten/_ergebnisse/r13-22n/tabelle-pruefsatz.json') }, () => {
  const tp = lade('tabelle-pruefsatz')
  assert.ok(tp.faelle.length > 0)
  for (const f of tp.faelle) assert.ok(['entwicklung', 'kalibrierung'].includes(f.gruppe), `${f.id}: ${f.gruppe}`)
  const tm = lade('tabelle-mydeadlift')
  for (const f of tm.faelle) assert.ok(!['S04', 'S07'].includes(f.person), `MyDeadlift-Testperson ${f.person}`)
})

test('Festschreibung: Hash im Repository entspricht den festgelegten Verfahren', () => {
  const datei = JSON.parse(readFileSync(path.join(HIER, 'verfahren-n.json'), 'utf8'))
  const jetzt = festschreibung()
  assert.equal(datei.hash, jetzt.hash, 'verfahren-n.json veraltet: auswerten.mjs neu laufen lassen und Änderung begründen')
  assert.deepEqual(datei.verfahren.map((v) => v.name), ['direkt', 'fuss', 'fuss2', 'regel', 'regel-sauber', 'logistisch'])
})

test('Die Grenze von «fuss» ist vorab festgelegt (0,5 Rumpflängen) und nicht an Daten angepasst', () => {
  assert.equal(FUSS_GRENZE, 0.5)
  const m = trainiere('fuss', [{ m: { abhebenP80: 3 }, regel: 'back_squat' }], [])
  assert.equal(entscheide(m, 'back_squat', { abhebenP80: 0.6 }).ok, false, 'Training darf die Grenze nicht lockern')
})
