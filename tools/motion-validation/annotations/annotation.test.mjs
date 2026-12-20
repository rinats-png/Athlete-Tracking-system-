/**
 * Prüffälle kydon.annotation.v1 (node --test): Herkunftsschutz.
 *  - auto_* und ki_visuell_geprueft werden nie als mensch_geprueft/professionell
 *    gespeichert oder umgeschrieben
 *  - KYDON-Ausgaben nie Referenz (auch nicht `original`)
 *  - Modellschätzungen der Datensätze nie referenzTauglich
 *  - Übergang nach kydon.bewegung.v1 nur mit geeigneter Markierung
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pruefeSchreibrecht, pruefeUebergang, speichere, validiere } from './validator.mjs'
import { alsBewegungsprobe } from './importer.mjs'

const SHA = 'a'.repeat(64)
const auto = { art: 'auto_einzelmodell', quelle: 'Posenmodell X', verfahren: 'Regelzähler', version: '1' }
const kydon = { art: 'auto_einzelmodell', system: 'kydon', quelle: 'KYDON produktiver Lauf', verfahren: 'stepCounter', version: '1.0.0' }
const basis = (herkunft, ereignisse = []) => ({ format: 'kydon.annotation.v1', video: { datensatz: 't', sha256: SHA }, herkunft, ereignisse })
const wdh = (id, h) => ({ id, art: 'wiederholung', von: 0.1, bis: 2.9, konfidenz: null, ...(h ? { herkunft: h } : {}) })
const mensch = { art: 'mensch_geprueft', quelle: 'Sichtprüfung', verfahren: 'Kontaktbogen', version: '1', pruefung: { durch: 'mensch', kennung: 'pruefer-1', zeitpunkt: '2026-12-20T12:00:00Z', basiertAuf: 'wdh-1' } }

test('gültige automatische Annotation', () => {
  assert.deepEqual(validiere(basis(auto, [wdh('wdh-1')])).fehler, [])
})

test('Herkunft ist Pflicht: Art, Quelle, Verfahren, Version', () => {
  const v = validiere(basis({ art: 'auto_einzelmodell', quelle: 'x' }))
  assert.ok(v.fehler.some((f) => f.includes('verfahren')))
  assert.ok(v.fehler.some((f) => f.includes('version')))
  assert.ok(!validiere(basis({ ...auto, art: 'geraten' })).ok)
})

test('KYDON-Ausgaben sind nie Referenz – auch nicht original', () => {
  for (const art of ['original', 'professionell', 'mensch_geprueft', 'ki_visuell_geprueft']) {
    const v = validiere(basis({ ...kydon, art, ...(art === 'mensch_geprueft' ? { pruefung: mensch.pruefung } : {}) }))
    assert.ok(v.fehler.some((f) => f.includes('KYDON')), art)
  }
  assert.ok(!validiere(basis({ art: 'original', quelle: 'Ergebnis KYDON-App', verfahren: 'x', version: '1' })).ok)
  assert.ok(validiere(basis(kydon)).ok)
})

test('mensch_geprueft nur mit Prüfvermerk', () => {
  assert.ok(!validiere(basis({ ...mensch, pruefung: undefined })).ok)
  assert.ok(validiere(basis(mensch)).ok)
})

test('automatische Schreiber dürfen nie mensch_geprueft oder professionell schreiben', () => {
  for (const art of ['mensch_geprueft', 'professionell', 'original']) {
    const h = art === 'mensch_geprueft' ? mensch : { ...auto, art }
    assert.ok(!pruefeSchreibrecht(basis(h), 'automatisch').ok, art)
    assert.ok(!pruefeSchreibrecht(basis(h), 'ki_visuell').ok, art)
  }
  assert.ok(!pruefeSchreibrecht(basis({ ...auto, art: 'ki_visuell_geprueft' }), 'automatisch').ok)
  assert.ok(pruefeSchreibrecht(basis({ ...auto, art: 'ki_visuell_geprueft' }), 'ki_visuell').ok)
  assert.ok(!pruefeSchreibrecht(basis(auto, [wdh('wdh-1', mensch)]), 'automatisch').ok)
})

test('auto_* und ki_visuell_geprueft werden nie umgeschrieben', () => {
  for (const vorher of ['auto_einzelmodell', 'auto_mehrmodell', 'ki_visuell_geprueft']) {
    const alt = basis({ ...auto, art: vorher }, [wdh('wdh-1')])
    for (const nachher of ['mensch_geprueft', 'professionell', 'original']) {
      const h = nachher === 'mensch_geprueft' ? mensch : { ...auto, art: nachher }
      assert.ok(!pruefeUebergang(alt, basis(h, [wdh('wdh-1')])).ok, `${vorher}→${nachher} oben`)
      assert.ok(!pruefeUebergang(alt, basis({ ...auto, art: vorher }, [wdh('wdh-1', h)])).ok, `${vorher}→${nachher} Ereignis`)
    }
  }
})

test('menschliche Prüfung = neues Ereignis mit Vermerk, gespeichert nur vom Schreiber mensch', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'r13v-anno-'))
  const datei = path.join(dir, 'a.json')
  speichere(datei, basis(auto, [wdh('wdh-1')]), { schreiber: 'automatisch' })
  const mitPruefung = basis(auto, [wdh('wdh-1'), wdh('wdh-1-geprueft', mensch)])
  assert.throws(() => speichere(datei, mitPruefung, { schreiber: 'automatisch' }), /Schreibrecht/)
  assert.throws(() => speichere(datei, mitPruefung, { schreiber: 'ki_visuell' }), /Schreibrecht/)
  speichere(datei, mitPruefung, { schreiber: 'mensch' })
  // Umschreiben des automatischen Ereignisses bleibt verboten, auch für den Menschen
  assert.throws(() => speichere(datei, basis(auto, [wdh('wdh-1', mensch), wdh('wdh-1-geprueft', mensch)]), { schreiber: 'mensch' }), /Übergang|Schreibrecht/)
  const gespeichert = JSON.parse(readFileSync(datei, 'utf8'))
  assert.equal(gespeichert.ereignisse[0].herkunft, undefined)
  assert.equal(gespeichert.ereignisse[1].herkunft.art, 'mensch_geprueft')
})

test('Modellschätzungen aus Datensätzen sind nie referenzTauglich', () => {
  const mp = { art: 'auto_einzelmodell', quelle: 'Datensatz-CSV', verfahren: 'MediaPipe Pose (aus Datensatz)', version: '1' }
  const reihe = (referenzTauglich, herkunft) => ({ ...basis({ ...auto, art: 'original' }), messreihen: [{ name: 'huefte', einheit: 'deg', referenzTauglich, herkunft, werte: [{ bild: 0, wert: 90 }] }] })
  assert.ok(validiere(reihe(false, mp)).ok)
  assert.ok(!validiere(reihe(true, mp)).ok)
  assert.ok(!validiere(reihe(true, { ...mp, art: 'original' })).ok)
})

test('kydon.bewegung.v1: nur geeignete Markierung mit Zeitpunkten', async () => {
  const zaehlung = basis(kydon, [wdh('wdh-1')])
  assert.ok(!alsBewegungsprobe(basis(auto, [wdh('w')]), zaehlung).ok)
  assert.ok(!alsBewegungsprobe(basis({ ...auto, art: 'ki_visuell_geprueft' }, [wdh('w')]), zaehlung).ok)
  assert.ok(!alsBewegungsprobe(basis({ ...auto, art: 'original' }, []), zaehlung).ok) // nur Anzahl, keine Zeiten
  const r = alsBewegungsprobe(basis(mensch, [wdh('w')]), zaehlung)
  assert.ok(r.ok)
  assert.equal(r.probe.herkunft, 'real')
  assert.equal(r.probe.messsystem, 'hand')
  // Gegen den echten Leser der App prüfen, sofern Node TypeScript laden kann.
  try {
    const { leseBewegungsprobe } = await import('../../../src/domain/motionValidation.ts')
    const g = leseBewegungsprobe(r.probe)
    assert.ok(g.ok, JSON.stringify(g))
  } catch (e) {
    if (!/Unknown file extension|ERR_UNKNOWN_FILE_EXTENSION|Cannot find module|strip/i.test(String(e))) throw e
  }
})
