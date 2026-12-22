import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'

/** Vorschlag 49: keine Zusage «ab einer Minute verlässlich»; die Zeitgrenzen heissen KYDON-Regel. */

const SPRACHEN = {
  de: 'KYDON-Regel, nicht wissenschaftlich geprüft:',
  en: 'KYDON rule, not scientifically reviewed:',
  es: 'Regla de KYDON, sin revisión científica:',
  fr: 'Règle KYDON, non vérifiée scientifiquement :',
  nl: 'KYDON-regel, niet wetenschappelijk getoetst:',
  sv: 'KYDON-regel, inte vetenskapligt granskad:',
  da: 'KYDON-regel, ikke videnskabeligt efterprøvet:',
  nb: 'KYDON-regel, ikke vitenskapelig vurdert:',
}

test('der Methodentext der HRV-Messung beruft sich in keiner Sprache auf Esco & Flatt', () => {
  for (const [sprache, regel] of Object.entries(SPRACHEN)) {
    const datei = new URL(`../src/i18n/${sprache}.extra.json`, import.meta.url)
    const { method } = (JSON.parse(readFileSync(datei, 'utf-8')) as { hrv: { method: string } }).hrv
    expect.soft(method, sprache).not.toContain('Esco')
    expect.soft(method, sprache).toContain(regel)
  }
})

test('auch das Formelregister führt die Arbeit nicht als Quelle', () => {
  expect(JSON.stringify(FORMULA_REGISTRY)).not.toContain('Esco')
})
