import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { METHOD_EVIDENCE, evidenceForTest } from '../src/data/methodEvidence'
import { SPRACHEN, pruefeUebersetzt, pruefeVerboten, texte } from './streichungen'

/** Studienverweise: nur, was im Register steht (Vorschläge 0, 1, 17). */
const quelle = texte(METHOD_EVIDENCE)

test('die falschen Zuordnungen zu Studien sind weg', () => {
  expect(evidenceForTest('special_judo_fitness_test')).toEqual([])
  expect(evidenceForTest('special_wrestling_fitness_test')).toEqual([])
  expect(METHOD_EVIDENCE.map((e) => e.nct)).not.toContain('NCT07083258')
  expect(evidenceForTest('gi_grip_hang').map((e) => e.nct)).toContain('NCT07095153')
})

test('keine der gestrichenen Aussagen steht mehr in einer Sprache', () => {
  pruefeVerboten(quelle, {
    de: ['im Labor und im Feld', 'Elite-Ringerinnen', 'Für keine dieser Grössen ist ein numerischer Normbereich'],
    en: ['in the laboratory and in the field', 'Elite female wrestlers', 'No numeric reference range is published for any of these'],
    es: ['en laboratorio y en campo', 'Luchadoras de élite', 'No hay rango de referencia numérico publicado'],
    fr: ['en laboratoire et sur le terrain', 'Lutteuses élites', "Aucune plage de référence numérique n'est publiée"],
    nl: ['in het laboratorium en in het veld', 'Vrouwelijke eliteworstelaars', 'is een numeriek referentiebereik gepubliceerd'],
    sv: ['i laboratorium och i fält', 'Elitbrottare, kvinnor', 'Inget numeriskt referensintervall är publicerat'],
    da: ['i laboratoriet og i felten', 'Kvindelige elitebrydere', 'Der er ikke publiceret et numerisk referenceområde'],
    nb: ['i laboratoriet og i felt', 'Kvinnelige elitebrytere', 'Ingen numerisk referanseområde er publisert'],
  })
})

test('die neuen Texte sind in allen Sprachen übersetzt', () => {
  pruefeUebersetzt(quelle, [
    'Propriozeption, Handkraft und Judogi-Klimmzug',
    'Das Register liefert dafür keine belegte Norm.',
    'Functional Threshold Power und Peak Power Output.',
    'aber kein Testprotokoll und keine Normwerte',
  ])
})

test('der Hinweis behauptet keinen Ablauf mehr', () => {
  const teil: Record<string, string> = {
    de: 'nicht unbedingt mit diesem Ablauf', en: 'not necessarily with this procedure', es: 'no necesariamente con este procedimiento',
    fr: 'pas forcément avec ce protocole', nl: 'niet noodzakelijk met deze werkwijze', sv: 'inte nödvändigtvis med det här upplägget',
    da: 'ikke nødvendigvis med denne fremgangsmåde', nb: 'ikke nødvendigvis med denne framgangsmåten',
  }
  for (const sprache of SPRACHEN) {
    const extra = JSON.parse(readFileSync(new URL(`../src/i18n/${sprache}.extra.json`, import.meta.url), 'utf-8'))
    expect(extra.evidence.hint, sprache).toContain(teil[sprache])
  }
})
