import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * R13.5 Reproduzierbarer realer Ablauf (lokal, nur mit Datenbereich):
 * Ein Entwicklungsvideo von MyDeadlift wird von der Benchmark-Laufzeit
 * erneut vollständig verarbeitet (dekodieren, echtes Modell, Punkte,
 * produktiver Zähler) — in einen frischen Ordner, ohne Zwischenspeicher.
 * Erwartet: dieselben Punkte und dieselbe Zählung wie der gespeicherte Lauf
 * (Erkennung auf der CPU ist deterministisch). Ob die Zählung die erwartete
 * 1 trifft, steht im Bericht (docs/r13/bewegungserkennung.md), nicht hier.
 *
 * Ohne Daten (CI, frischer Rechner) wird der Fall übersprungen; Videos
 * gehören nicht ins Repository.
 */
const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
const manifestDatei = path.join(DATEN, '_manifeste', 'mydeadlift.json')

test('MyDeadlift: ein Entwicklungsvideo reproduzierbar Ende zu Ende', async () => {
  test.skip(!existsSync(manifestDatei), 'Datenbereich mit MyDeadlift fehlt')
  test.setTimeout(240_000)
  const manifest = JSON.parse(readFileSync(manifestDatei, 'utf8'))
  const ordner = path.join(DATEN, '_ergebnisse', 'mydeadlift')
  const e = manifest.eintraege.find((x: { gruppe: string; sha256: string }) => x.gruppe === 'entwicklung' && existsSync(path.join(ordner, `${x.sha256}.json`)))
  test.skip(!e, 'noch kein gespeicherter Lauf')
  const alt = JSON.parse(readFileSync(path.join(ordner, `${e.sha256}.json`), 'utf8'))
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kydon-r13-'))
  try {
    const { lauf } = await import('../../tools/motion-validation/inference/laufzeit.mjs')
    const bericht = await lauf({ datensatz: 'mydeadlift', nur: e.id, ausgabe: tmp, neu: true, port: String(4339) })
    expect(bericht.fehler).toBe(0)
    const datei = readdirSync(path.join(tmp, 'mydeadlift')).find((d) => d === `${e.sha256}.json`)!
    const neu = JSON.parse(readFileSync(path.join(tmp, 'mydeadlift', datei), 'utf8'))
    expect(neu.ergebnis.meta.bilder).toBe(alt.ergebnis.meta.bilder)
    expect(neu.ergebnis.meta.zeitabweichungMax).toBe(0)
    expect(neu.ergebnis.bilder.map((b: { ms: number }) => b.ms)).toEqual(alt.ergebnis.bilder.map((b: { ms: number }) => b.ms))
    expect(neu.ergebnis.bilder.map((b: { raw: unknown }) => b.raw)).toEqual(alt.ergebnis.bilder.map((b: { raw: unknown }) => b.raw))
    const dl = neu.ergebnis.auswertung.regeln.find((r: { regel: string }) => r.regel === 'deadlift')
    expect(dl.summary.reps.length).toBe(alt.ergebnis.auswertung.regeln.find((r: { regel: string }) => r.regel === 'deadlift').summary.reps.length)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
