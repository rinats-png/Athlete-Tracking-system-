// Scanbarkeit: jeder erzeugte QR-Code wird zurück in die Ziel-URL dekodiert.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'

const hier = dirname(fileURLToPath(import.meta.url))
const qr = join(hier, '..', '..', 'qr')
const ziel = readFileSync(join(qr, 'ziel.txt'), 'utf8').trim()

const pngs = readdirSync(qr).filter((f) => f.endsWith('.png'))

test('es gibt je Variante hell und dunkel mindestens einen PNG-Code', () => {
  assert.ok(pngs.some((f) => f.includes('hell-auf-dunkel')))
  assert.ok(pngs.some((f) => f.includes('dunkel-auf-hell')))
})

for (const f of pngs) {
  test(`QR dekodiert zur Ziel-URL: ${f}`, () => {
    const bild = PNG.sync.read(readFileSync(join(qr, f)))
    const r = jsQR(new Uint8ClampedArray(bild.data), bild.width, bild.height, { inversionAttempts: 'attemptBoth' })
    assert.ok(r, `${f}: nicht erkannt`)
    assert.equal(r.data, ziel)
    assert.ok(bild.width >= 600, 'Auflösung mindestens 600 px')
  })
}

test('Ziel-URL enthält die Kampagnenparameter und keine personenbezogenen Daten', () => {
  const u = new URL(ziel)
  assert.equal(u.searchParams.get('utm_source'), 'shirt')
  assert.equal(u.searchParams.get('utm_medium'), 'qr')
  assert.equal(u.searchParams.get('utm_campaign'), 'frankfurt_2027')
  assert.equal(u.searchParams.get('utm_content'), 'athlete_001')
  assert.equal(u.hostname.endsWith('.invalid'), true, 'Testziel muss reserviert sein')
})
