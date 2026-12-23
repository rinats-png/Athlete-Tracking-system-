import { expect, test, type Page } from '@playwright/test'
import { openDemo, readDict } from './helpers'

/**
 * Keine zusammengefassten Kunstzahlen in der Anzeige (Produktdoktrin §9, §10, §14).
 * Die Rechnung dahinter (Stufe, Trainerhinweis) bleibt unberührt.
 */

const SPRACHEN = ['de', 'en', 'es', 'fr', 'nl', 'da', 'sv', 'nb']

test('der tote Text «Kydon-Index» ist in keiner Sprache mehr', () => {
  for (const sprache of SPRACHEN) expect.soft(readDict(sprache).body?.index, sprache).toBeUndefined()
})
