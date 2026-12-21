// Prüffälle der Duplikatprüfung (node --test). Arbeiten ausschließlich mit
// synthetischen Dateien und Hash-Listen in temporären Ordnern. Keine echten
// Datensätze, keine Ergebnisse, keine Sperrliste.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Testsperre, ladeAufteilung, AUFTEILUNG_SCHEMA } from './testsperre.mjs'
import {
  SCHEMA_ANFRAGE, SCHEMA_ANTWORT, SCHEMA_SPERRLISTE, bewerte, erstelleAnfrage, pruefeAnfrage,
  pruefeAntwort, pruefeSperrliste, sha256Datei,
} from './duplikat.mjs'
import { anfrageAusDatensatz, auswerten } from './duplikat-anfrage.mjs'

const HIER = dirname(fileURLToPath(import.meta.url))
const sha = (text) => createHash('sha256').update(text).digest('hex')
const A = sha('synthetisch-A')
const B = sha('synthetisch-GLEICH')
const D = sha('synthetisch-D')
const X = sha('synthetisch-X')

function umgebung() {
  const basis = mkdtempSync(join(tmpdir(), 'duplikat-'))
  const datenDir = join(basis, 'daten')
  const ds = join(datenDir, 'SYN-ds')
  for (const [rel, inhalt] of [
    ['dev/a.mp4', 'synthetisch-A'],
    ['dev/b.mp4', 'synthetisch-GLEICH'],
    ['dev/notiz.txt', 'kein Video'],
    ['test/c.mp4', 'synthetisch-GLEICH'],
    ['unbekannt/d.mp4', 'synthetisch-D'],
  ]) {
    mkdirSync(dirname(join(ds, rel)), { recursive: true })
    writeFileSync(join(ds, rel), inhalt)
  }
  const aufteilungPfad = join(basis, 'aufteilung.json')
  writeFileSync(aufteilungPfad, JSON.stringify({
    schema: AUFTEILUNG_SCHEMA,
    datensaetze: {
      'SYN-ds': {
        standard: 'unbekannt',
        regeln: [
          { gruppe: 'entwicklung', muster: '^dev/', grund: 'synthetisch: Entwicklung' },
          { gruppe: 'test', muster: '^test/', grund: 'synthetisch: Test' },
        ],
      },
    },
    ergebnisse: { regeln: [], standard: 'entwicklung' },
  }))
  const aufteilung = ladeAufteilung(aufteilungPfad)
  const protokollPfad = join(basis, 'protokoll.jsonl')
  const gate = new Testsperre({
    werkzeug: 'duplikat-test',
    datenDir,
    aufteilung,
    protokollPfad,
    parameterPfad: join(basis, 'kein-parameterabschluss.json'),
    repoDir: basis,
  })
  const protokoll = () => (existsSync(protokollPfad)
    ? readFileSync(protokollPfad, 'utf8').split('\n').filter(Boolean).map((z) => JSON.parse(z))
    : [])
  return { basis, ds, gate, protokoll, aufbewahren: () => rmSync(basis, { recursive: true, force: true }) }
}

test('Hash einer leeren Datei entspricht dem bekannten SHA-256-Wert', () => {
  const u = umgebung()
  try {
    const leer = join(u.basis, 'leer.bin')
    writeFileSync(leer, '')
    assert.equal(sha256Datei(leer), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  } finally { u.aufbewahren() }
})

test('Hash einer großen Datei wird blockweise korrekt gebildet', () => {
  const u = umgebung()
  try {
    const p = join(u.basis, 'gross.bin')
    const block = Buffer.alloc(1024 * 1024 + 17, 7)
    writeFileSync(p, Buffer.concat([block, block, Buffer.from('ende')]))
    assert.equal(sha256Datei(p), createHash('sha256').update(Buffer.concat([block, block, Buffer.from('ende')])).digest('hex'))
  } finally { u.aufbewahren() }
})

test('Anfrage entfernt Doppelte, sortiert und lehnt Fremdformate ab', () => {
  const a = erstelleAnfrage([B, A, B], { id: 'x1', zeit: '2026-12-21T00:00:00.000Z' })
  assert.deepEqual(a.hashes, [A, B].sort())
  assert.equal(a.schema, SCHEMA_ANFRAGE)
  assert.throws(() => erstelleAnfrage(['kein-hash']), /ungültiger Hash/)
  assert.throws(() => erstelleAnfrage(['A'.repeat(64)]), /ungültiger Hash/)
  assert.throws(() => erstelleAnfrage(null), /Hashliste fehlt/)
})

test('Anfrage-Prüfung meldet doppelte Hashes und falsches Schema', () => {
  const f = pruefeAnfrage({ schema: 'falsch', anfrageId: 'x', hashes: [A, A] })
  assert.ok(f.includes('schema falsch'))
  assert.ok(f.includes('doppelte Hashes in der Liste'))
})

test('Sperrlisten-Prüfung: Algorithmus, Anzahl und Hash-Form', () => {
  const gut = { schema: SCHEMA_SPERRLISTE, algorithmus: 'sha256', anzahl: 2, hashes: [A, B] }
  assert.deepEqual(pruefeSperrliste(gut), [])
  assert.ok(pruefeSperrliste({ ...gut, algorithmus: 'md5' }).includes('algorithmus ist nicht sha256'))
  assert.ok(pruefeSperrliste({ ...gut, anzahl: 3 }).includes('anzahl passt nicht zur Liste'))
  assert.ok(pruefeSperrliste({ ...gut, hashes: [A, 'nicht-hex'] }).includes('ungültiger Hash in der Sperrliste'))
  assert.ok(pruefeSperrliste({ ...gut, hashes: [A, A], anzahl: 2 }).includes('doppelte Hashes in der Sperrliste'))
})

test('Antwort: vollständig und korrekt → Treffer mit genau den «ja»-Hashes', () => {
  const anfrage = erstelleAnfrage([A, B], { id: 'q1' })
  const antwort = { schema: SCHEMA_ANTWORT, anfrageId: 'q1', ergebnisse: { [A]: 'nein', [B]: 'ja' } }
  const r = bewerte(anfrage, antwort)
  assert.equal(r.status, 'treffer')
  assert.deepEqual(r.hashes, [B])
  assert.equal(r.treffer, 1)
})

test('Antwort ohne Treffer → kein_treffer (ausdrücklich nicht «sauber»)', () => {
  const anfrage = erstelleAnfrage([A], { id: 'q2' })
  const r = bewerte(anfrage, { schema: SCHEMA_ANTWORT, anfrageId: 'q2', ergebnisse: { [A]: 'nein' } })
  assert.equal(r.status, 'kein_treffer')
  assert.equal(r.treffer, 0)
})

test('Leere Anfrage → keine_dateien, kein Treffer', () => {
  const anfrage = erstelleAnfrage([], { id: 'q3' })
  assert.equal(bewerte(anfrage, { schema: SCHEMA_ANTWORT, anfrageId: 'q3', ergebnisse: {} }).status, 'keine_dateien')
})

test('Unstimmige Antworten werden als nicht_pruefbar gewertet (fail closed)', () => {
  const anfrage = erstelleAnfrage([A, B], { id: 'q4' })
  const basis = { schema: SCHEMA_ANTWORT, anfrageId: 'q4', ergebnisse: { [A]: 'nein', [B]: 'ja' } }
  const faelle = {
    'fehlender Hash': { ...basis, ergebnisse: { [A]: 'nein' } },
    'zusätzlicher Hash': { ...basis, ergebnisse: { ...basis.ergebnisse, [D]: 'nein' } },
    'Wert ungleich ja/nein': { ...basis, ergebnisse: { [A]: 'nein', [B]: 'vielleicht' } },
    'falsche anfrageId': { ...basis, anfrageId: 'andere' },
    'zusätzliches Feld (Inhalt)': { ...basis, inhalt: 'Bytes' },
    'ergebnisse fehlen': { schema: SCHEMA_ANTWORT, anfrageId: 'q4' },
    'keine Antwort': null,
  }
  for (const [name, antwort] of Object.entries(faelle)) {
    const r = bewerte(anfrage, antwort)
    assert.equal(r.status, 'nicht_pruefbar', `${name} muss nicht prüfbar sein`)
  }
  assert.equal(bewerte(anfrage, basis).status, 'treffer')
})

test('Antwortprüfung nennt Anzahlen, keine Hash-Werte', () => {
  const anfrage = erstelleAnfrage([A], { id: 'q5' })
  const f = pruefeAntwort(anfrage, { schema: SCHEMA_ANTWORT, anfrageId: 'q5', ergebnisse: { [D]: 'ja' } })
  assert.ok(f.some((m) => /1 Hash\(es\) in der Antwort wurden nicht angefragt/.test(m)))
  assert.ok(f.some((m) => /1 angefragte\(r\) Hash\(es\) ohne Antwort/.test(m)))
  assert.ok(!f.join(' ').includes(D), 'Fehlermeldungen dürfen keine Hash-Werte enthalten')
})

test('Entwicklungsseite: nur freigegebene Dateien werden gehasht, Testdaten nie', () => {
  const u = umgebung()
  try {
    const gehasht = []
    const { anfrage, zuordnung, gesperrt } = anfrageAusDatensatz({
      gate: u.gate,
      kennung: 'SYN-ds',
      hashFn: (p) => { gehasht.push(p); return sha256Datei(p) },
    })
    assert.deepEqual(zuordnung.map((z) => z.datei).sort(), ['dev/a.mp4', 'dev/b.mp4'])
    assert.equal(gesperrt, 2, 'Test- und unbekannte Datei werden gezählt, nicht gehasht')
    assert.ok(gehasht.every((p) => !/[\\/](test|unbekannt)[\\/]/.test(p)), 'gesperrte Ordner dürfen nicht gehasht werden')
    assert.equal(gehasht.length, 2)
    assert.deepEqual(anfrage.hashes, [A, B].sort())
    const freigaben = u.protokoll().filter((z) => z.ereignis === 'freigabe')
    assert.equal(freigaben.length, 2, 'jede gehashte Datei ist im Protokoll')
    assert.ok(!freigaben.some((z) => z.datei.startsWith('test/')))
  } finally { u.aufbewahren() }
})

test('Entwicklungsseite läuft nie mit --endtest', () => {
  const u = umgebung()
  try {
    const gate = new Testsperre({ werkzeug: 'duplikat-test', datenDir: u.gate.datenDir, aufteilung: u.gate.aufteilung, protokollPfad: u.gate.protokollPfad, endtest: true })
    assert.throws(() => anfrageAusDatensatz({ gate, kennung: 'SYN-ds' }), /ohne --endtest/)
  } finally { u.aufbewahren() }
})

test('Auswertung ordnet Treffer lokal den Dateipfaden zu', () => {
  const anfrage = erstelleAnfrage([A, B], { id: 'q6' })
  const antwort = { schema: SCHEMA_ANTWORT, anfrageId: 'q6', ergebnisse: { [A]: 'nein', [B]: 'ja' } }
  const zuordnung = [{ hash: A, datei: 'dev/a.mp4' }, { hash: B, datei: 'dev/b.mp4' }]
  const r = auswerten({ anfrage, antwort, zuordnung })
  assert.equal(r.status, 'treffer')
  assert.deepEqual(r.dateien, ['dev/b.mp4'])
})

test('Verdrahtung: die Entwicklungsseite kennt die Sperrliste nicht', () => {
  const quelle = readFileSync(join(HIER, 'duplikat-anfrage.mjs'), 'utf8')
  assert.ok(!quelle.includes('KYDON_SPERRLISTE'), 'Entwicklungsseite darf die Sperrliste nicht anfordern')
  assert.ok(!quelle.includes('gegenstelle'), 'Entwicklungsseite darf die Gegenstelle nicht importieren')
  assert.ok(!quelle.includes('ladeSperrliste') && !quelle.includes('beantworte('), 'keine Gegenstellen-Funktionen auf dieser Seite')
})
