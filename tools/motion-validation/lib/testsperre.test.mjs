// Prüffälle der zentralen Testsperre (node --test). Arbeiten ausschließlich in
// temporären Ordnern mit leeren Platzhalterdateien. Keine echten Datensätze.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  AUFTEILUNG_PFAD, GesperrtFehler, Testsperre, gruppeVon, ladeAufteilung, pruefeParameterabschluss,
  pruefeProtokoll, regelTrifft, ergebnisGruppe,
} from './testsperre.mjs'

const real = ladeAufteilung(AUFTEILUNG_PFAD)

function umgebung() {
  const basis = mkdtempSync(join(tmpdir(), 'testsperre-'))
  const datenDir = join(basis, 'daten')
  const raw = join(datenDir, 'B-mydeadlift', 'raw', 'Gerakan Benar')
  mkdirSync(raw, { recursive: true })
  for (const n of ['GB_S01_R01.mp4', 'GB_S02_R01.mp4', 'GB_S04_R01.mp4', 'GB_S07_R01.mp4']) writeFileSync(join(raw, n), '')
  writeFileSync(join(datenDir, 'B-mydeadlift', 'raw', 'Extracted_keypoints.csv'), '')
  return { basis, datenDir, raw, aufbewahren: () => rmSync(basis, { recursive: true, force: true }) }
}

const sperre = (u, extra = {}) => new Testsperre({
  werkzeug: 'pruefung',
  datenDir: u.datenDir,
  parameterPfad: join(u.basis, 'kein-parameterabschluss.json'),
  repoDir: u.basis,
  ...extra,
})

function protokollZeilen(u) {
  const p = join(u.datenDir, '_protokoll', 'freigaben.jsonl')
  return existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean).map((z) => JSON.parse(z)) : []
}

test('Testgruppe B (S04) wird verweigert und protokolliert', () => {
  const u = umgebung()
  try {
    assert.throws(() => sperre(u).freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S04_R01.mp4'), GesperrtFehler)
    const z = protokollZeilen(u)
    assert.equal(z.at(-1).ereignis, 'verweigert')
    assert.equal(z.at(-1).gruppe, 'test')
  } finally { u.aufbewahren() }
})

test('Entwicklungsperson S01 wird freigegeben und protokolliert', () => {
  const u = umgebung()
  try {
    const abs = sperre(u).freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S01_R01.mp4', { sha256Manifest: 'ab' })
    assert.ok(abs.endsWith('GB_S01_R01.mp4'))
    const z = protokollZeilen(u)
    assert.equal(z.at(-1).ereignis, 'freigabe')
    assert.equal(z.at(-1).sha256, 'ab')
    assert.equal(z.at(-1).werkzeug, 'pruefung')
  } finally { u.aufbewahren() }
})

test('Datensatz ohne Eintrag ist gesperrt (unbekannt)', () => {
  const u = umgebung()
  try {
    assert.throws(() => sperre(u).freigeben('X-unbekannt', 'a.mp4'), GesperrtFehler)
  } finally { u.aufbewahren() }
})

test('Testgruppe A ist vollständig gesperrt, auch mit Manifestvermerk entwicklung', () => {
  const e = gruppeVon(real, 'A-multiview-fitness', 'Dataset Exercise-wise/subject_001.mp4', { manifestGruppe: 'entwicklung' })
  assert.equal(e.gruppe, 'unbekannt')
})

test('N und P sind bis zur dokumentierten Personenliste gesperrt', () => {
  assert.equal(gruppeVon(real, 'N-arkit-vicon', 'x.csv').gruppe, 'unbekannt')
  assert.equal(gruppeVon(real, 'P-freemocap-validation', 'sub-001.parquet').gruppe, 'unbekannt')
})

test('M-Testpersonen S01, S06, S08 sind test; M-Rest ist gesperrt', () => {
  assert.equal(gruppeVon(real, 'M-fatigue-squat', 'rep_S06_07.csv').gruppe, 'test')
  assert.equal(gruppeVon(real, 'M-fatigue-squat', 'rep_S03_07.csv').gruppe, 'unbekannt')
})

test('Testregel hat Vorrang vor Entwicklungsregel bei Doppeltreffer', () => {
  const a = {
    datensaetze: { X: { standard: 'unbekannt', regeln: [
      { gruppe: 'entwicklung', muster: 'a', grund: 'dev' },
      { gruppe: 'test', muster: 'a', grund: 'test' },
    ] } },
  }
  assert.equal(gruppeVon(a, 'X', 'a.mp4').gruppe, 'test')
})

test('Manifest kann nicht öffnen: unbekannter Standard bleibt gesperrt', () => {
  const a = { datensaetze: { X: { standard: 'unbekannt', regeln: [] } } }
  assert.equal(gruppeVon(a, 'X', 'b.mp4', { manifestGruppe: 'entwicklung' }).gruppe, 'unbekannt')
})

test('Gemischte CSV bleibt auch mit endtest gesperrt', () => {
  const u = umgebung()
  try {
    assert.throws(() => sperre(u, { endtest: true }).freigeben('B-mydeadlift', 'raw/Extracted_keypoints.csv'), GesperrtFehler)
  } finally { u.aufbewahren() }
})

test('endtest ohne Parameterabschluss wird abgelehnt und protokolliert', () => {
  const u = umgebung()
  try {
    assert.throws(() => sperre(u, { endtest: true }).freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S04_R01.mp4'), /Parameterabschluss fehlt/)
    assert.match(protokollZeilen(u).at(-1).grund, /Testfreigabe abgelehnt/)
  } finally { u.aufbewahren() }
})

test('Rekursive Suche schließt Testpfade aus und öffnet keine Datei', () => {
  const u = umgebung()
  try {
    const { erlaubt, gesperrt } = sperre(u).sucheDateien('B-mydeadlift', join(u.datenDir, 'B-mydeadlift'), { filter: (p) => /\.mp4$/.test(p) })
    const namen = erlaubt.map((p) => p.split('/').pop())
    assert.deepEqual(namen, ['GB_S01_R01.mp4', 'GB_S02_R01.mp4'])
    assert.equal(gesperrt.test, 2)
    assert.equal(protokollZeilen(u).at(-1).ereignis, 'suche')
  } finally { u.aufbewahren() }
})

test('Protokoll ist anhängend und die Kette prüft sich', () => {
  const u = umgebung()
  try {
    sperre(u).freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S01_R01.mp4')
    sperre(u).freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S02_R01.mp4')
    const p = join(u.datenDir, '_protokoll', 'freigaben.jsonl')
    assert.equal(pruefeProtokoll(p).ok, true)
    assert.equal(protokollZeilen(u).length, 2)
    const zeilen = readFileSync(p, 'utf8').split('\n')
    zeilen[0] = zeilen[0].replace('"werkzeug":"pruefung"', '"werkzeug":"manipuliert"')
    writeFileSync(p, zeilen.join('\n'))
    const pr = pruefeProtokoll(p)
    assert.equal(pr.ok, false)
    assert.equal(pr.fehler[0].grund, 'Prüfsumme passt nicht')
  } finally { u.aufbewahren() }
})

test('Scheitert das Protokoll, wird keine Datei freigegeben (fail closed)', () => {
  const u = umgebung()
  try {
    writeFileSync(join(u.basis, 'blockiert'), '')
    const s = sperre(u, { protokollPfad: join(u.basis, 'blockiert', 'freigaben.jsonl') })
    assert.throws(() => s.freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S01_R01.mp4'))
  } finally { u.aufbewahren() }
})

test('Testergebnisse sind gesperrt, Entwicklungsergebnisse nicht', () => {
  const u = umgebung()
  try {
    assert.throws(() => sperre(u).freigebenErgebnis('bericht-test.json'), GesperrtFehler)
    assert.equal(sperre(u).freigebenErgebnis('bericht-entwicklung.json').endsWith('bericht-entwicklung.json'), true)
    assert.equal(ergebnisGruppe(real, 'endtest-ausgewertet.json').gruppe, 'test')
  } finally { u.aufbewahren() }
})

test('Parameterabschluss wird nur mit echtem Commit und passenden Prüfsummen akzeptiert', () => {
  const repo = mkdtempSync(join(tmpdir(), 'pa-repo-'))
  try {
    const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim()
    execFileSync('git', ['init', '-q', repo])
    writeFileSync(join(repo, 'parameter.json'), '{"schwelle":0.5}\n')
    git('add', '.')
    execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 'test'])
    const commit = git('rev-parse', 'HEAD')
    const sha = createHash('sha256').update(readFileSync(join(repo, 'parameter.json'))).digest('hex')
    const pfad = join(repo, 'parameterabschluss.json')
    const vorlage = {
      schema: 'kydon.testsperre.parameterabschluss.v1', commit, modellversion: 'test-1',
      parameter: { schwelle: 0.5 }, bewertungsregeln: ['Regel 1'], festgeschriebenAm: '2026-12-20T00:00:00Z',
      pruefsummen: { 'parameter.json': sha },
    }
    writeFileSync(pfad, JSON.stringify(vorlage))
    assert.equal(pruefeParameterabschluss({ pfad, repoDir: repo }).ok, true)
    writeFileSync(pfad, JSON.stringify({ ...vorlage, pruefsummen: { 'parameter.json': '0'.repeat(64) } }))
    assert.match(pruefeParameterabschluss({ pfad, repoDir: repo }).grund, /prüfsumme weicht ab/)
    writeFileSync(pfad, JSON.stringify({ ...vorlage, commit: 'f'.repeat(40) }))
    assert.match(pruefeParameterabschluss({ pfad, repoDir: repo }).grund, /commit unbekannt/)
    writeFileSync(pfad, JSON.stringify({ ...vorlage, bewertungsregeln: [] }))
    assert.match(pruefeParameterabschluss({ pfad, repoDir: repo }).grund, /bewertungsregeln/)
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('Testfreigabe mit gültigem Parameterabschluss wird protokolliert', () => {
  const repo = mkdtempSync(join(tmpdir(), 'pa-ok-'))
  const u = umgebung()
  try {
    const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim()
    execFileSync('git', ['init', '-q', repo])
    writeFileSync(join(repo, 'p.json'), '{}\n')
    git('add', '.')
    execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', 't'])
    const commit = git('rev-parse', 'HEAD')
    const sha = createHash('sha256').update('{}\n').digest('hex')
    const pfad = join(repo, 'pa.json')
    writeFileSync(pfad, JSON.stringify({
      schema: 'kydon.testsperre.parameterabschluss.v1', commit, modellversion: 'm-9',
      parameter: {}, bewertungsregeln: ['r'], festgeschriebenAm: '2026-12-20T00:00:00Z', pruefsummen: { 'p.json': sha },
    }))
    const s = sperre(u, { endtest: true, parameterPfad: pfad, repoDir: repo })
    s.freigeben('B-mydeadlift', 'raw/Gerakan Benar/GB_S04_R01.mp4')
    const eintrag = protokollZeilen(u).at(-1)
    assert.equal(eintrag.ereignis, 'testfreigabe')
    assert.equal(eintrag.modellversion, 'm-9')
    assert.equal(eintrag.commit, commit)
  } finally { rmSync(repo, { recursive: true, force: true }); u.aufbewahren() }
})

test('Relative Muster treffen Dateinamen und Teilpfade', () => {
  assert.equal(regelTrifft({ gruppe: 'test', dateien: ['x.csv'], grund: '' }, 'raw/x.csv'), true)
  assert.equal(regelTrifft({ gruppe: 'test', personen: ['S04'], grund: '' }, 'a/GB_S04_R01.mp4'), true)
  assert.equal(regelTrifft({ gruppe: 'test', personen: ['S04'], grund: '' }, 'a/GB_S040_R01.mp4'), false)
})

test('Ungültige Aufteilung wird beim Laden abgewiesen', () => {
  const u = umgebung()
  try {
    const pfad = join(u.basis, 'kaputt.json')
    writeFileSync(pfad, JSON.stringify({ schema: 'falsch', datensaetze: {} }))
    assert.throws(() => ladeAufteilung(pfad), /schema/)
    writeFileSync(pfad, JSON.stringify({ schema: 'kydon.testsperre.aufteilung.v1', datensaetze: { X: { standard: 'unbekannt', regeln: [{ gruppe: 'komisch', muster: 'a', grund: 'g' }] } } }))
    assert.throws(() => ladeAufteilung(pfad), /gruppe «komisch»/)
  } finally { u.aufbewahren() }
})

test('Werkzeugnamen werden über Aliase auf die Aufteilung abgebildet', () => {
  // mydeadlift (Manifestname) muss dieselben Regeln treffen wie B-mydeadlift.
  assert.equal(gruppeVon(real, 'mydeadlift', 'raw/Gerakan Benar/GB_S04_R01.mp4').gruppe, 'test')
  assert.equal(gruppeVon(real, 'mydeadlift', 'raw/Gerakan Benar/GB_S01_R01.mp4').gruppe, 'entwicklung')
  assert.equal(gruppeVon(real, 'multiview', 'x.mp4').gruppe, 'unbekannt')
})
