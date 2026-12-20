import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { istGesperrt, seitenAuftrag, waehle } from '../../tools/motion-validation/lib/auswahl.mjs'
import { erkenneFormat } from '../../tools/motion-validation/importers/formate.mjs'

/**
 * R13.9/R13.14: Die Testgruppe ist gesperrt, und Dateinamen oder Labels
 * fließen nie in die Erkennung.
 */
const manifest = {
  eintraege: [
    { id: 'a1', gruppe: 'entwicklung', datei: '/daten/GB/GB_S01_R01.mp4', labels: { kategorie: 'GB' }, person: 'S01' },
    { id: 'b2', gruppe: 'test', datei: '/daten/GB/GB_S04_R01.mp4', labels: { kategorie: 'GB' }, person: 'S04' },
    { id: 'c3', datei: '/daten/x.mp4' },
    { id: 'd4', gruppe: 'entwicklung', datei: '/daten/PB/PB_S02_R01.mp4', labels: { kategorie: 'PB' }, person: 'S02' },
  ],
}

test.describe('Testgruppe gesperrt, keine Labels in der Erkennung (R13.9)', () => {
  test('ohne --endtest: Test und unbekannte Gruppe werden nicht gewählt', () => {
    const w = waehle(manifest)
    expect(w.auswahl.map((e) => e.id)).toEqual(['a1', 'd4'])
    expect(w.gesperrt).toBe(2)
    expect(istGesperrt({ gruppe: 'test' })).toBe(true)
    expect(istGesperrt({})).toBe(true)
    // Auch eine ausdrückliche Teilmenge öffnet die Sperre nicht.
    expect(waehle(manifest, { nur: ['b2', 'c3'] }).auswahl).toEqual([])
  })

  test('nur mit --endtest werden gesperrte Videos gewählt', () => {
    expect(waehle(manifest, { endtest: true }).auswahl.map((e) => e.id)).toEqual(['a1', 'b2', 'c3', 'd4'])
  })

  test('Der Auftrag an die Seite enthält keinen Dateinamen, kein Label, keine Person', () => {
    const konfig = { dekodierung: 'suchen', erkennung: { model: 'lite', delegate: 'CPU', aufloesung: 480 }, leistung: { fps: null, auslassen: null, seed: 1, geraetMs: null }, regeln: ['EX_STR_BAR_003_KREUZHEBEN'] }
    const a = seitenAuftrag({ token: 'abc123', pts: [0, 0.033], konfig })
    const text = JSON.stringify(a)
    for (const verboten of ['GB_S01', 'S01', '.mp4', '/daten', 'kategorie', 'gruppe', 'entwicklung', 'person']) expect(text).not.toContain(verboten)
    expect(a.videoUrl).toBe('/__video/abc123')
    // Die Laufzeit baut den Auftrag nur über seitenAuftrag.
    const lauf = readFileSync('tools/motion-validation/inference/laufzeit.mjs', 'utf8')
    expect(lauf).toMatch(/const auftrag = seitenAuftrag\(\{ token, pts: meta\.pts, konfig: k \}\)/)
    expect(lauf).toMatch(/verarbeite\(a\), auftrag\)/)
  })

  test('Formaterkennung am Inhalt', () => {
    expect(erkenneFormat('landing/public/film/messschwankung.mp4')).toMatchObject({ art: 'video', format: 'mp4' })
    expect(erkenneFormat('package.json')).toMatchObject({ art: 'json' })
  })
})
