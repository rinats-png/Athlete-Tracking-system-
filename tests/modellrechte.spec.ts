/**
 * R13.21-R / Betreiberentscheidung 21.12.2026 §4: Modellrechte.
 *
 * Prüft ohne Browser und ohne Netz:
 *  1. Produktbau (public/, dist/): nur Gewichte mit geklärten Rechten, mit der im Inventar
 *     festgehaltenen Prüfsumme.
 *  2. Gesperrte Gewichte (ungeklärt oder nicht kommerziell laut docs/r13/modellinventar.json)
 *     kommen in keiner Build-Eingabe vor (public/, dist/, src/, Build-Konfiguration).
 *  3. Produktcode lädt Modelle nur von der eigenen Herkunft (`/models/…`), nie von einer
 *     externen Adresse und nie aus dem lokalen Modellverzeichnis.
 *  4. Werkzeuge laden ohne ausdrückliches `--laden` nichts (Abbruch mit Hinweis).
 *  5. Werkzeuge haben keinen Erstabruf-Vertrauensmodus: jede Datei braucht eine festgeschriebene
 *     SHA-256.
 *  6. Katalog: jedes Modell mit `imProdukt: true` hat eine Apache-2.0-Gewichtslizenz.
 */
import { test, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const WURZEL = resolve(fileURLToPath(new URL('..', import.meta.url)))
const GEWICHT_ENDUNG = /\.(task|tflite|onnx|gguf|pth|pt|safetensors|ckpt|h5|pb|caffemodel|mlmodel)$/i
const URL_MODELL = /https?:\/\/[^\s'"`)]+\.(task|tflite|onnx|gguf|pth|pt|safetensors)\b/i

type Inventar = {
  eintraege: { pfad: string; art: string; sha256: string; lizenzstatus: string; produktfaehig: boolean; ort: string }[]
}
const inventar: Inventar = JSON.parse(readFileSync(join(WURZEL, 'docs/r13/modellinventar.json'), 'utf8'))
const gewichte = inventar.eintraege.filter((e) => e.art === 'gewicht' || e.art === 'archiv')
/** Zugelassen im Produktbau: geklärt UND produktfähig. Schlüssel: Pfad ab public/ bzw. dist/. */
const imProdukt = new Map(
  gewichte.filter((e) => e.produktfaehig && e.lizenzstatus === 'geklärt').map((e) => [e.pfad.replace(/^public\//, ''), e.sha256]),
)
/** Gesperrt: alles, was im Inventar nicht «geklärt» ist. Prüfsummen dürfen in keiner Build-Eingabe auftauchen. */
const gesperrteSha = new Set(gewichte.filter((e) => e.lizenzstatus !== 'geklärt').map((e) => e.sha256))

function dateien(verzeichnis: string): string[] {
  if (!existsSync(verzeichnis)) return []
  const out: string[] = []
  for (const name of readdirSync(verzeichnis)) {
    if (name === 'node_modules') continue
    const voll = join(verzeichnis, name)
    if (statSync(voll).isDirectory()) out.push(...dateien(voll))
    else out.push(voll)
  }
  return out
}
const sha256 = (datei: string) => createHash('sha256').update(readFileSync(datei)).digest('hex')

test.describe('Modellrechte: Produktbau', () => {
  test('public/ und dist/ enthalten nur Gewichte mit geklärtem Recht und bekannter Prüfsumme', () => {
    const fehler: string[] = []
    for (const wurzel of ['public', 'dist']) {
      const basis = join(WURZEL, wurzel)
      for (const datei of dateien(basis).filter((d) => GEWICHT_ENDUNG.test(d))) {
        const schluessel = relative(basis, datei).split('\\').join('/')
        const soll = imProdukt.get(schluessel)
        if (!soll) fehler.push(`${wurzel}/${schluessel}: nicht im Inventar als geklärt und produktfähig`)
        else if (sha256(datei) !== soll) fehler.push(`${wurzel}/${schluessel}: Prüfsumme weicht vom Inventar ab`)
      }
    }
    expect(fehler, fehler.join('\n')).toEqual([])
  })

  test('keine gesperrte Prüfsumme in public/, dist/, src/ oder Build-Konfiguration', () => {
    const eingaben = [
      ...dateien(join(WURZEL, 'public')),
      ...dateien(join(WURZEL, 'dist')),
      ...dateien(join(WURZEL, 'src')),
      ...['vite.config.ts', 'vite.config.js', 'index.html'].map((f) => join(WURZEL, f)).filter(existsSync),
    ]
    const treffer = eingaben
      .filter((d) => GEWICHT_ENDUNG.test(d))
      .filter((d) => gesperrteSha.has(sha256(d)))
      .map((d) => relative(WURZEL, d))
    expect(treffer, `gesperrte Gewichte im Bau: ${treffer.join(', ')}`).toEqual([])
  })

  test('Build-Eingaben verweisen nicht auf das lokale Modellverzeichnis', () => {
    const quellen = dateien(join(WURZEL, 'src')).filter((d) => /\.(ts|tsx|js|mjs|json)$/.test(d))
    const treffer = quellen.filter((d) => /kydon-daten|_modelle/.test(readFileSync(d, 'utf8'))).map((d) => relative(WURZEL, d))
    expect(treffer).toEqual([])
  })
})

test.describe('Modellrechte: Nachladesperre', () => {
  test('Produktcode lädt Modelle nur über den eigenen Pfad, und nur lite/full', () => {
    const quellen = dateien(join(WURZEL, 'src')).filter((d) => /\.(ts|tsx)$/.test(d))
    const extern = quellen.filter((d) => URL_MODELL.test(readFileSync(d, 'utf8'))).map((d) => relative(WURZEL, d))
    expect(extern, `Modell-URL im Produktcode: ${extern.join(', ')}`).toEqual([])

    const pose = readFileSync(join(WURZEL, 'src/lib/pose.ts'), 'utf8')
    expect(pose).toMatch(/export type PoseModel = 'lite' \| 'full'/)
    expect(pose).toMatch(/const modelUrl = \(model: PoseModel\) => `\/models\/pose_landmarker_\$\{model\}\.task`/)
  })

  test('Werkzeug Modellsetup lädt ohne --laden nichts und bricht mit Hinweis ab', () => {
    const daten = mkdtempSync(join(tmpdir(), 'kydon-modelle-'))
    const lauf = spawnSync('bash', ['scripts/r13/modelle-setup-wsl2.sh'], {
      cwd: WURZEL, env: { ...process.env, KYDON_DATEN: daten, KYDON_DRY_RUN: '' }, encoding: 'utf8',
    })
    expect(lauf.status).toBe(3)
    expect(lauf.stderr).toContain('--laden')
    expect(existsSync(join(daten, '_modelle'))).toBe(false)
  })

  test('Werkzeug VLM-Setup lädt ohne --laden nichts und bricht mit Hinweis ab', () => {
    const daten = mkdtempSync(join(tmpdir(), 'kydon-vlm-'))
    const lauf = spawnSync('bash', ['scripts/r13/vlm-setup-wsl2.sh', '--modell', 'smolvlm2-500m'], {
      cwd: WURZEL, env: { ...process.env, KYDON_DATEN: daten, KYDON_DRY_RUN: '' }, encoding: 'utf8',
    })
    expect(lauf.status).toBe(3)
    expect(lauf.stderr).toContain('--laden')
    expect(existsSync(join(daten, '_modelle'))).toBe(false)
  })

  test('Werkzeuge: keine Erstabruf-Prüfsumme (kein Vertrauen beim ersten Abruf)', () => {
    for (const datei of ['scripts/r13/modelle-setup-wsl2.sh', 'scripts/r13/vlm-setup-wsl2.sh']) {
      const text = readFileSync(join(WURZEL, datei), 'utf8')
      expect(text, datei).not.toMatch(/>> "\$summen"/)
      expect(text, datei).not.toMatch(/api_sha\(/)
      expect(text, datei).toMatch(/\^\[0-9a-f\]\{64\}\$/)
    }
  })
})

test.describe('Modellrechte: Katalog und Inventar', () => {
  test('jedes Modell im Produkt hat eine Apache-2.0-Gewichtslizenz', () => {
    const kat = JSON.parse(readFileSync(join(WURZEL, 'tools/motion-validation/modelle/katalog.json'), 'utf8'))
    const verstoss = kat.modelle
      .filter((m: { imProdukt: boolean }) => m.imProdukt)
      .filter((m: { lizenzGewichte: string }) => !/^Apache-2\.0/.test(m.lizenzGewichte))
      .map((m: { id: string }) => m.id)
    expect(verstoss).toEqual([])
  })

  test('Inventar: jede gesperrte Datei ist als nicht produktfähig markiert', () => {
    const falsch = inventar.eintraege.filter((e) => e.lizenzstatus !== 'geklärt' && e.produktfaehig)
    expect(falsch.map((e) => e.pfad)).toEqual([])
  })
})
