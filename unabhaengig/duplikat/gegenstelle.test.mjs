// Prüffälle der Gegenstelle der Duplikatprüfung (node --test). Nur synthetische
// Dateien in temporären Ordnern und synthetische Sperrlisten. Die echte
// Sperrliste der unabhängigen Instanz wird hier nie benötigt.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Testsperre, ladeAufteilung, AUFTEILUNG_SCHEMA } from '../../tools/motion-validation/lib/testsperre.mjs'
import { SCHEMA_ANTWORT, SCHEMA_SPERRLISTE, bewerte } from '../../tools/motion-validation/lib/duplikat.mjs'
import { anfrageAusDatensatz, auswerten } from '../../tools/motion-validation/lib/duplikat-anfrage.mjs'
import { beantworte, ladeSperrliste, sperrlisteErstellen } from './gegenstelle.mjs'

const sha = (text) => createHash('sha256').update(text).digest('hex')
const A = sha('synthetisch-A')
const GLEICH = sha('synthetisch-GLEICH')
const E = sha('synthetisch-E')

function ordnerMit(basis, eintraege) {
  for (const [rel, inhalt] of eintraege) {
    mkdirSync(dirname(join(basis, rel)), { recursive: true })
    writeFileSync(join(basis, rel), inhalt)
  }
  return basis
}

/** Synthetische Umgebung: Entwicklungsdatensatz mit einem Duplikat einer Testdatei. */
function umgebung() {
  const basis = mkdtempSync(join(tmpdir(), 'gegenstelle-'))
  const datenDir = join(basis, 'daten')
  const ds = join(datenDir, 'SYN-ds')
  ordnerMit(ds, [
    ['dev/a.mp4', 'synthetisch-A'],
    ['dev/b.mp4', 'synthetisch-GLEICH'],
    ['test/c.mp4', 'synthetisch-GLEICH'],
    ['test/e.mov', 'synthetisch-E'],
  ])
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
  const gate = new Testsperre({
    werkzeug: 'gegenstelle-test',
    datenDir,
    aufteilung: ladeAufteilung(aufteilungPfad),
    protokollPfad: join(basis, 'protokoll.jsonl'),
    parameterPfad: join(basis, 'kein-parameterabschluss.json'),
    repoDir: basis,
  })
  return { basis, datenDir, ds, gate, aufbewahren: () => rmSync(basis, { recursive: true, force: true }) }
}

test('Sperrliste aus einem Testordner: nur Hashes, Duplikate zusammengeführt', () => {
  const u = umgebung()
  try {
    const s = sperrlisteErstellen(join(u.ds, 'test'))
    assert.equal(s.schema, SCHEMA_SPERRLISTE)
    assert.equal(s.algorithmus, 'sha256')
    assert.equal(s.anzahlDateien, 2)
    assert.deepEqual(s.hashes, [E, GLEICH].sort())
    assert.equal(s.anzahl, 2)
    assert.ok(!JSON.stringify(s).includes('c.mp4'), 'Dateinamen gehören nicht in die Sperrliste')
  } finally { u.aufbewahren() }
})

test('Sperrliste laden: gültige Datei wird gelesen, kaputte abgelehnt', () => {
  const u = umgebung()
  try {
    const gut = join(u.basis, 'sperr.json')
    writeFileSync(gut, JSON.stringify(sperrlisteErstellen(join(u.ds, 'test'))))
    assert.ok(ladeSperrliste(gut).has(GLEICH))
    const kaputt = join(u.basis, 'kaputt.json')
    writeFileSync(kaputt, JSON.stringify({ schema: SCHEMA_SPERRLISTE, algorithmus: 'md5', anzahl: 1, hashes: [GLEICH] }))
    assert.throws(() => ladeSperrliste(kaputt), /Sperrliste ungültig/)
  } finally { u.aufbewahren() }
})

test('Ende zu Ende: Entwicklungsseite fragt, Gegenstelle antwortet, Entwicklung erkennt das Duplikat', () => {
  const u = umgebung()
  try {
    // Entwicklungsseite: nur freigegebene Dateien werden gehasht.
    const { anfrage, zuordnung } = anfrageAusDatensatz({ gate: u.gate, kennung: 'SYN-ds' })
    assert.equal(anfrage.hashes.length, 2)
    // Gegenstelle: kennt die Sperrliste, antwortet je Hash mit ja/nein.
    const sperrPfad = join(u.basis, 'sperr.json')
    writeFileSync(sperrPfad, JSON.stringify(sperrlisteErstellen(join(u.ds, 'test'))))
    const antwort = beantworte(anfrage, ladeSperrliste(sperrPfad), { geprueftAm: '2026-12-21T00:00:00.000Z' })
    assert.equal(antwort.schema, SCHEMA_ANTWORT)
    assert.equal(antwort.anfrageId, anfrage.anfrageId)
    assert.deepEqual(Object.keys(antwort.ergebnisse).sort(), [...anfrage.hashes].sort())
    assert.ok(!JSON.stringify(antwort).includes('dev/'), 'Antwort enthält keine Dateinamen')
    // Entwicklungsseite: bewertet lokal und ordnet den Treffer der eigenen Datei zu.
    const r = auswerten({ anfrage, antwort, zuordnung })
    assert.equal(r.status, 'treffer')
    assert.deepEqual(r.dateien, ['dev/b.mp4'])
    assert.equal(bewerte(anfrage, antwort).treffer, 1)
  } finally { u.aufbewahren() }
})

test('Leere Sperrliste: alle Antworten «nein», kein Treffer', () => {
  const u = umgebung()
  try {
    const { anfrage } = anfrageAusDatensatz({ gate: u.gate, kennung: 'SYN-ds' })
    const leer = join(u.basis, 'leer.json')
    writeFileSync(leer, JSON.stringify({ schema: SCHEMA_SPERRLISTE, algorithmus: 'sha256', anzahl: 0, hashes: [] }))
    const antwort = beantworte(anfrage, ladeSperrliste(leer))
    assert.ok(Object.values(antwort.ergebnisse).every((v) => v === 'nein'))
    assert.equal(bewerte(anfrage, antwort).status, 'kein_treffer')
  } finally { u.aufbewahren() }
})

test('Gegenstelle lehnt ungültige Anfragen ab', () => {
  assert.throws(() => beantworte({ schema: 'falsch', anfrageId: 'x', hashes: [A] }, new Set()), /Anfrage ungültig/)
})
