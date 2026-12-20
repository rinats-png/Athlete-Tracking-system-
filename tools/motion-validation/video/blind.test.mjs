/**
 * Prüffälle blinde Pakete (node --test): Zulässigkeitssperre, keine verräterischen
 * Inhalte, getrennte Zuordnung, Vergleich erst nach gespeicherter Antwort.
 * Läuft vollständig in einem temporären Datenbereich mit einem synthetischen Video.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'

const tmp = mkdtempSync(path.join(os.tmpdir(), 'r13v-blind-'))
process.env.KYDON_DATEN = tmp
mkdirSync(path.join(tmp, '_manifeste'), { recursive: true })
mkdirSync(path.join(tmp, 'syn'), { recursive: true })
const video = path.join(tmp, 'syn', 'SYN_S99_R01.mp4')
const ff = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x284:rate=30:duration=2', '-pix_fmt', 'yuv420p', video])
assert.equal(ff.status, 0)
const sha = 'ab'.repeat(32)
const eintrag = { datei: video, rel: 'Kategorie Ordner/SYN_S99_R01.mp4', gruppe: 'entwicklung', person: 'S99', labels: { kategorie: 'GB' }, referenz: { wiederholungen: 1, herkunft: 'test' }, id: sha.slice(0, 16), sha256: sha }
writeFileSync(path.join(tmp, '_manifeste', 'synthetisch-test.json'), JSON.stringify({ eintraege: [eintrag] }))
writeFileSync(path.join(tmp, '_manifeste', 'mydeadlift.json'), JSON.stringify({ eintraege: [{ ...eintrag, sha256: 'cd'.repeat(32), id: 'cd'.repeat(8) }, { ...eintrag, gruppe: 'test', sha256: null, id: 'pfad-x', rel: 'X/T_S04_R01.mp4' }] }))

const b = await import('./blind.mjs')
const lib = await import('./lib.mjs')

test('kein Paket ohne kiBildpruefung «zulaessig»', () => {
  assert.equal(b.kiBildpruefung('mydeadlift').status, 'ungeklaert')
  assert.equal(b.kiBildpruefung('unbekannt-xy').status, 'ungeklaert')
  assert.throws(() => b.erzeugePaket({ ...lib.findeEintrag('cd'.repeat(8)), datensatz: 'mydeadlift' }), /kiBildpruefung/)
})

test('Verarbeitungsort wird getrennt geprüft', () => {
  assert.deepEqual(b.ORTE, ['lenovo_lokal', 'gehostete_umgebung', 'externes_ki_modell', 'veroeffentlichung'])
  const md = b.kiBildpruefung('mydeadlift')
  assert.equal(md.orte.externes_ki_modell, 'nicht_zulaessig')
  assert.notEqual(md.orte.lenovo_lokal, 'zulaessig')
  assert.throws(() => b.erzeugePaket(lib.findeEintrag(sha.slice(0, 16), 'synthetisch-test'), { ort: 'mond' }), /Verarbeitungsort/)
})

test('Testgruppe gesperrt', () => {
  assert.throws(() => b.erzeugePaket({ ...lib.findeEintrag('pfad-x'), datensatz: 'synthetisch-test' }), /Gesperrt/)
})

test('Paket vollständig, blind und getrennt zugeordnet', () => {
  const e = lib.findeEintrag(sha.slice(0, 16), 'synthetisch-test')
  const { kennung, ordner } = b.erzeugePaket(e, { anzahl: 24 })
  assert.match(kennung, /^p-[0-9a-f]{12}$/)
  const p = b.pruefePaket(kennung)
  assert.ok(p.ok, JSON.stringify(p.probleme))
  assert.equal(p.bilder, 24)
  assert.equal(p.boegen, 2)
  const dateien = readdirSync(ordner).sort()
  assert.deepEqual(dateien, ['aufgabe.md', 'bogen-01.jpg', 'bogen-02.jpg', 'paket.json'])
  const texte = readFileSync(path.join(ordner, 'aufgabe.md'), 'utf8') + readFileSync(path.join(ordner, 'paket.json'), 'utf8')
  for (const verboten of ['SYN_S99', sha, sha.slice(0, 16), 'S99', 'Kategorie Ordner', '_zuordnung', 'kydon', 'erwartet']) assert.ok(!texte.toLowerCase().includes(verboten.toLowerCase()), `verrät ${verboten}`)
  const z = JSON.parse(readFileSync(path.join(tmp, '_blind', '_zuordnung.json'), 'utf8'))
  assert.equal(z.pakete[kennung].sha256, sha)
  const pj = JSON.parse(readFileSync(path.join(ordner, 'paket.json'), 'utf8'))
  assert.equal(pj.kiBildpruefung.status, 'zulaessig')
  assert.equal(pj.verarbeitungsort, 'externes_ki_modell')
  // Vergleich erst nach gespeicherter Antwort
  assert.equal(b.vergleiche(kennung).status, 'keineAntwort')
  writeFileSync(path.join(ordner, 'antwort.json'), JSON.stringify({ uebung: 'x', vollstaendigeWiederholungen: 2, unsicher: [{ vonT: 0.5, bisT: 1, grund: 'unscharf' }] }))
  const v = b.vergleiche(kennung)
  assert.equal(v.antwort.herkunft, 'ki_visuell_geprueft')
  assert.deepEqual(v.widerspruch, ['KI 2 ≠ Referenz 1'])
  assert.ok(v.nachextraktion.length >= 1)
  // Verrat wird erkannt
  writeFileSync(path.join(ordner, 'aufgabe.md'), 'Video SYN_S99_R01')
  assert.ok(b.pruefePaket(kennung).probleme.some((x) => x.includes('verrät')))
})

test('Ausgaben nie außerhalb der Datenbereiche', () => {
  assert.throws(() => lib.ausgabePfad('/home/user/Athlete-Tracking-system-/x.jpg'), /verweigert/)
  assert.throws(() => lib.ausgabePfad(path.join(tmp, '_blindx', 'a')), /verweigert/)
})
