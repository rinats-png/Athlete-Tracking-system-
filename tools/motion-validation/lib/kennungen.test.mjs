// Prüffälle der neutralen Projektkennungen (node --test). Arbeiten in temporären Ordnern.
// Die Vergleiche mit echten Zuordnungen laufen nur, wenn die lokale Zuordnung vorhanden ist;
// sonst wird der Fall ausdrücklich übersprungen und gemeldet.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  anonymisiere, baueZuordnung, KENNUNG_MUSTER, ladeOderAnlegen, mischen, neueKennung,
} from './kennungen.mjs'
import { zuordnungsPfad } from './zuordnung-gate.mjs'

const HIER = dirname(fileURLToPath(import.meta.url))
const DOKU = resolve(HIER, '..', '..', '..', 'docs', 'r13', 'datensaetze.json')
const INVENTAR = (k) => resolve(HIER, '..', 'manifests', `${k}.inventar.json`)

// Deterministischer Zufall für Prüffälle: Reihenfolge bleibt erhalten.
const identitaet = (l) => [...l]

test('neue Kennung hat das Schema PRJ-<Datensatz>-<Nr.>', () => {
  assert.equal(neueKennung('B', 3), 'PRJ-B-03')
  assert.equal(neueKennung('A', 26), 'PRJ-A-26')
})

test('Zuordnung ist eindeutig und deckt alle Originalkennungen ab', () => {
  const alte = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07']
  const z = baueZuordnung('B', alte)
  assert.equal(Object.keys(z).length, 7)
  assert.equal(new Set(Object.values(z)).size, 7)
  for (const v of Object.values(z)) assert.match(v, /^PRJ-B-\d{2}$/)
})

test('Doppelte Originalkennungen brechen ab', () => {
  assert.throws(() => baueZuordnung('B', ['S01', 'S01']), /Doppelte/)
})

test('mischen erhält alle Elemente', () => {
  const eingabe = [1, 2, 3, 4, 5]
  const ausgabe = mischen(eingabe)
  assert.deepEqual([...ausgabe].sort(), eingabe)
  assert.deepEqual(eingabe, [1, 2, 3, 4, 5])
})

test('anonymisiere ersetzt Schlüssel und Texte, Gruppenzahlen bleiben gleich', () => {
  const z = { S01: 'PRJ-B-02', S02: 'PRJ-B-01' }
  const obj = {
    jePerson: { S01: 44, S02: 11 },
    regel: 'Entwicklung S01,S02',
    kennung: 'B-mydeadlift',
  }
  const out = anonymisiere(obj, 'B', z)
  assert.deepEqual(out.jePerson, { 'PRJ-B-01': 11, 'PRJ-B-02': 44 })
  assert.equal(out.regel, 'Entwicklung PRJ-B-02,PRJ-B-01')
  assert.equal(out.kennung, 'B-mydeadlift')
})

test('anonymisiere bricht ab, wenn eine Kennung nicht zugeordnet ist', () => {
  assert.throws(() => anonymisiere({ t: 'S03' }, 'B', { S01: 'PRJ-B-01' }), /ohne Zuordnung/)
})

test('Muster erfassen nur echte Originalkennungen, nicht die Platzhalter', () => {
  assert.equal('subject_NNN'.match(KENNUNG_MUSTER.A), null)
  assert.equal('subject_id'.match(KENNUNG_MUSTER.A), null)
  assert.deepEqual('subject_012'.match(KENNUNG_MUSTER.A), ['subject_012'])
})

test('lokale Zuordnung wird angelegt (Rechte 600), danach wiederverwendet', () => {
  const daten = mkdtempSync(join(tmpdir(), 'kennungen-'))
  try {
    const erst = ladeOderAnlegen('B-mydeadlift', 'B', ['S01', 'S02'], { daten, zufall: identitaet })
    const pfad = zuordnungsPfad('B-mydeadlift', daten)
    assert.equal(statSync(pfad).mode & 0o777, 0o600)
    assert.equal(JSON.parse(readFileSync(pfad, 'utf8')).schema, 'kydon.kennungen.zuordnung.v1')
    const zweit = ladeOderAnlegen('B-mydeadlift', 'B', ['S01', 'S02'], { daten, zufall: (l) => l.reverse() })
    assert.deepEqual(zweit, erst)
  } finally {
    rmSync(daten, { recursive: true, force: true })
  }
})

test('fehlende Originalkennung in bestehender Zuordnung bricht ab', () => {
  const daten = mkdtempSync(join(tmpdir(), 'kennungen-'))
  try {
    ladeOderAnlegen('B-mydeadlift', 'B', ['S01'], { daten, zufall: identitaet })
    assert.throws(() => ladeOderAnlegen('B-mydeadlift', 'B', ['S01', 'S02'], { daten, zufall: identitaet }), /ohne Zuordnung/)
  } finally {
    rmSync(daten, { recursive: true, force: true })
  }
})

test('veröffentlichte Datensatzübersicht enthält keine Originalkennungen mehr', () => {
  const text = readFileSync(DOKU, 'utf8')
  assert.equal(KENNUNG_MUSTER.B.test(text), false, 'S01–S07 noch vorhanden')
  KENNUNG_MUSTER.B.lastIndex = 0
  assert.equal(KENNUNG_MUSTER.A.test(text), false, 'subject_NNN noch vorhanden')
  KENNUNG_MUSTER.A.lastIndex = 0
})

test('Gruppenzahlen vor und nach der Umstellung stimmen überein (lokal)', (t) => {
  const zuordnungDatei = zuordnungsPfad('B-mydeadlift', process.env.KYDON_DATEN ?? '/home/user/kydon-daten')
  if (!existsSync(zuordnungDatei) || !existsSync(INVENTAR('B-mydeadlift'))) {
    t.skip('lokale Zuordnung oder Bestandsaufnahme fehlt; Vergleich nicht möglich')
    return
  }
  const z = JSON.parse(readFileSync(zuordnungDatei, 'utf8')).zuordnung
  const vorher = JSON.parse(readFileSync(INVENTAR('B-mydeadlift'), 'utf8')).spezial.jePerson
  const nachher = JSON.parse(readFileSync(DOKU, 'utf8')).datensaetze.find((d) => d.kurz === 'B').spezial.jePerson
  assert.equal(Object.keys(nachher).length, Object.keys(vorher).length)
  for (const [alt, n] of Object.entries(vorher)) assert.equal(nachher[z[alt]], n, `Anzahl je Gruppe weicht ab`)
})
