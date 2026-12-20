// Verdrahtungsprüfung der Testsperre (node --test). Liest nur Quelltext des
// Werkzeugordners, keine Daten. Jede neue Datei mit Datenzugriff muss die
// Sperre importieren; bekannte Lücken stehen in lib/verdrahtung-basis.json
// mit Begründung und dürfen nur abnehmen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analysiere } from './verdrahtung.mjs'

const HIER = dirname(fileURLToPath(import.meta.url))
const basis = JSON.parse(readFileSync(join(HIER, 'verdrahtung-basis.json'), 'utf8'))
const ergebnis = analysiere()
const offenBekannt = new Map(basis.offen.map((e) => [e.datei, e]))
const offen = ergebnis.filter((e) => e.datenZugriff && !e.gesperrt).map((e) => e.rel)
const gesperrt = ergebnis.filter((e) => e.gesperrt).map((e) => e.rel)

test('Jede Datei mit Datenzugriff nutzt die Testsperre oder ist als offen erfasst', () => {
  const neu = offen.filter((d) => !offenBekannt.has(d))
  assert.deepEqual(neu, [], `Neue Datenzugriffe ohne Testsperre: ${neu.join(', ')}`)
})

test('Erfasste Lücken sind echt (Datei greift zu und nutzt die Sperre nicht)', () => {
  const veraltet = basis.offen.filter((e) => !offen.includes(e.datei)).map((e) => e.datei)
  assert.deepEqual(veraltet, [], `Eintrag entfernen (Datei nutzt nun die Sperre oder greift nicht mehr zu): ${veraltet.join(', ')}`)
})

test('Jede Lücke hat eine Begründung und einen Termin', () => {
  for (const e of basis.offen) {
    assert.ok(e.grund && e.grund.length > 10, `Begründung fehlt: ${e.datei}`)
    assert.ok(e.frist, `Frist fehlt: ${e.datei}`)
  }
})

test('Gesperrte Werkzeuge: Zentrale Lesewerkzeuge nutzen die Sperre', () => {
  for (const d of ['inventory.mjs', 'inference/laufzeit.mjs', 'importers/mydeadlift.mjs', 'statistics/mydeadlift.mjs']) {
    assert.ok(gesperrt.includes(d), `${d} muss die Testsperre nutzen`)
  }
})
