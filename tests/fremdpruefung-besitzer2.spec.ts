import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { buildDemoData } from '../src/data/demoSeed'
import { isDemoStore } from '../src/lib/store/demoStore'
import { parseStoredData } from '../src/lib/store/schema'
import type { StoredData } from '../src/lib/store/localStore'

/**
 * Fremdprüfung zu BR-b: Was am Beispielbestand gehört jemandem, und was nicht?
 * `KYDON_SAMEN`: Ordner mit Beispielbeständen der ausgelieferten Fassung (seed-*.json), sonst übersprungen.
 */
const lies = (raw: unknown) => parseStoredData(JSON.parse(JSON.stringify(raw))).data!
const neu = () => lies(buildDemoData())

test('DB1 die unberührten Beispieldaten von heute zählen nicht', () => { expect(isDemoStore(neu(), buildDemoData() as StoredData)).toBe(true) })

for (const n of ['heute', 'alt']) test(`DB2 unberührte Beispieldaten der ausgelieferten Fassung (${n} geladen) zählen nicht`, () => {
  const p = `${process.env.KYDON_SAMEN}/seed-${n}.json`
  test.skip(!existsSync(p), 'kein Beispielbestand')
  expect(isDemoStore(lies(JSON.parse(readFileSync(p, 'utf8'))), buildDemoData() as StoredData)).toBe(true)
})

test('DB3 jede einzelne Änderung eines Menschen zählt', () => {
  const still: string[] = []
  const probe = (weg: string, tu: (d: StoredData) => void) => { const d = neu(); tu(d); if (isDemoStore(d, buildDemoData() as StoredData)) still.push(weg) }
  const muster = neu()
  // Jedes Blatt im Profil und jedes einfache Feld am Athleten einmal ändern.
  const geh = (o: Record<string, unknown>, pfad: string[]) => { for (const [k, v] of Object.entries(o)) {
    const p = [...pfad, k]
    if (v && typeof v === 'object' && !Array.isArray(v)) { geh(v as Record<string, unknown>, p); continue }
    probe(p.join('.'), (d) => { let z = d.athletes[0] as unknown as Record<string, unknown>; for (const s of pfad) z = z[s] as Record<string, unknown>; z[k] = Array.isArray(v) ? [...v, ...(v.length ? [{ ...(typeof v[0] === 'object' ? v[0] : {}), id: 'eigen', demo: undefined }] : [{ id: 'eigen' }])] : typeof v === 'number' ? v + 1 : typeof v === 'boolean' ? !v : 'MARKE' })
  } }
  geh(muster.athletes[0] as unknown as Record<string, unknown>, [])
  // Eine Eintragung aus den Beispielen verändert statt neu angelegt.
  for (const [k, v] of Object.entries(muster.athletes[0])) if (Array.isArray(v) && v[0] && typeof v[0] === 'object')
    probe(`${k}[0] verändert`, (d) => { const e = (d.athletes[0] as unknown as Record<string, Record<string, unknown>[]>)[k][0]; const f = Object.keys(e).find((x) => typeof e[x] === 'number') ?? 'note'; e[f] = typeof e[f] === 'number' ? (e[f] as number) + 1 : 'MARKE' })
  for (const k of Object.keys(muster).filter((k) => !['athletes', 'version'].includes(k))) probe(`Bestand.${k}`, (d) => { (d as unknown as Record<string, unknown>)[k] = Array.isArray((d as unknown as Record<string, unknown>)[k]) ? [{ id: 'eigen' }] : 'MARKE' })
  console.log('DB3 unbemerkt:', still.join(', '))
})
