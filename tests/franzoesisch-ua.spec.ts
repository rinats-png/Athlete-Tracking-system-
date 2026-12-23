import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('Französisch nennt die Lasteinheit überall «UA»', () => {
  for (const file of ['fr.json', 'fr.extra.json', 'content/fr.json']) {
    expect(readFileSync(`src/i18n/${file}`, 'utf8'), file).not.toMatch(/\bAU\b/)
  }
})
