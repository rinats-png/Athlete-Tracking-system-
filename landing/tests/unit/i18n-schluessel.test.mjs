// Statische Prüfung: alle markierten Schlüssel der Startseite existieren in allen acht Sprachen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const landing = join(hier, '..', '..')
const SPRACHEN = ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']

const html = readFileSync(join(landing, 'index.html'), 'utf8')
const genutzt = new Set()
for (const m of html.matchAll(/data-i18n(?:-html|-aria|-alt)?="([^"]+)"/g)) genutzt.add(m[1])

const schluessel = {}
for (const l of SPRACHEN) {
  const src = readFileSync(join(landing, 'src', 'i18n', `${l}.ts`), 'utf8')
  schluessel[l] = new Set([...src.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]))
}

test('Sprachdateien haben dieselben Schlüssel', () => {
  const ref = schluessel.en
  for (const l of SPRACHEN) {
    const fehlt = [...ref].filter((k) => !schluessel[l].has(k))
    const zuviel = [...schluessel[l]].filter((k) => !ref.has(k))
    assert.deepEqual(fehlt, [], `${l}: fehlende Schlüssel`)
    assert.deepEqual(zuviel, [], `${l}: überzählige Schlüssel`)
  }
})

test('alle Schlüssel der Startseite existieren in allen acht Sprachen', () => {
  for (const l of SPRACHEN) {
    const fehlt = [...genutzt].filter((k) => !schluessel[l].has(k))
    assert.deepEqual(fehlt, [], `${l}: fehlen auf der Startseite genutzt`)
  }
})

test('nicht mehr benötigte Umschalter-Schlüssel sind entfernt', () => {
  for (const l of SPRACHEN) assert.equal(schluessel[l].has('nav.theme'), false, `${l}: nav.theme`)
})
