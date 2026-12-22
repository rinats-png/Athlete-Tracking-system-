import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { DISCIPLINES } from '../src/data/sportProfiles'
import { DISCIPLINE_SYNONYMS, TEST_SYNONYMS } from '../src/data/searchSynonyms'
import { isTypo, searchAll, searchSports, sportDocs, testDocs } from '../src/domain/search'
import type { Localized } from '../src/i18n/pick'

/**
 * Sport- und Testsuche je Sprache (Sprintauftrag §12): Synonym, Oberbegriff,
 * Disziplin- oder Testname, Schreibvariante und Vertipper.
 */
type Case = { synonym: [string, string]; umbrella: [string, string]; name: [string, string]; spelling: [string, string]; typo: [string, string]; test: [string, string]; category: [string, string] }

// [Eingabe, erwartete Disziplin, Sportbereich (Oberbegriff) oder Test]
const CASES: Record<string, Case> = {
  de: { synonym: ['Kraul', 'freestyle'], umbrella: ['Kampfsport', 'combat'], name: ['Feuerwehr', 'firefighter'], spelling: ['Ruecken', 'backstroke'], typo: ['Maraton Lauf', 'marathon'], test: ['Kniebeuge', 'back_squat_1rm'], category: ['Schnellkraft', 'countermovement_jump'] },
  en: { synonym: ['mixed martial arts', 'mma'], umbrella: ['martial arts', 'combat'], name: ['half marathon', 'half_marathon'], spelling: ['halfmarathon', 'half_marathon'], typo: ['baskteball', 'basketball'], test: ['pullup', 'pull_up_max_reps'], category: ['strength endurance', 'plank_hold'] },
  da: { synonym: ['Thaiboksning', 'muay_thai'], umbrella: ['holdsport', 'team'], name: ['Brydning', 'wrestling'], spelling: ['Haandbold', 'handball'], typo: ['Svomning', 'swimming'], test: ['dødløft', 'deadlift_1rm'], category: ['udholdenhed', 'cooper_12min'] },
  es: { synonym: ['artes marciales mixtas', 'mma'], umbrella: ['deportes de equipo', 'team'], name: ['Baloncesto', 'basketball'], spelling: ['futbol', 'football'], typo: ['natacoin', 'swimming'], test: ['peso muerto', 'deadlift_1rm'], category: ['resistencia', 'cooper_12min'] },
  fr: { synonym: ['boxe thaï', 'muay_thai'], umbrella: ['arts martiaux', 'combat'], name: ['Escrime', 'fencing'], spelling: ['athletisme', 'athletics'], typo: ['Escirme', 'fencing'], test: ['développé couché', 'bench_press_1rm'], category: ['puissance', 'countermovement_jump'] },
  nb: { synonym: ['fribryting', 'wrestling'], umbrella: ['lagidrett', 'team'], name: ['Håndball', 'handball'], spelling: ['Handball', 'handball'], typo: ['Fekitng', 'fencing'], test: ['markløft', 'deadlift_1rm'], category: ['hurtighet', 'sprint_10m'] },
  nl: { synonym: ['borstcrawl', 'freestyle'], umbrella: ['vechtsport', 'combat'], name: ['Schermen', 'fencing'], spelling: ['volley ball', 'volleyball'], typo: ['voetbla', 'football'], test: ['bankdrukken', 'bench_press_1rm'], category: ['snelheid', 'sprint_10m'] },
  sv: { synonym: ['fribrottning', 'wrestling'], umbrella: ['friidrott', 'athletics'], name: ['Handboll', 'handball'], spelling: ['fjaril', 'butterfly'], typo: ['Fotbool', 'football'], test: ['marklyft', 'deadlift_1rm'], category: ['uthållighet', 'cooper_12min'] },
}

/** Namen der Sprache dazulegen wie beim Laden in der App, ohne die Kataloge zu verändern. */
function inLanguage<T extends { name: Localized }>(items: T[], lang: string): T[] {
  if (lang === 'de' || lang === 'en') return items
  const table = JSON.parse(readFileSync(new URL(`../src/i18n/content/${lang}.json`, import.meta.url), 'utf8')) as Record<string, string>
  return items.map((i) => ({ ...i, name: { ...i.name, [lang]: table[i.name.en] ?? i.name.en } }))
}

for (const [lang, c] of Object.entries(CASES)) {
  test(`Suche ${lang}: Synonym, Oberbegriff, Name, Schreibweise, Vertipper, Test, Kategorie`, () => {
    const sports = inLanguage(DISCIPLINES, lang)
    const docs = [...testDocs(inLanguage(TEST_CATALOG, lang), sports), ...sportDocs(sports)]
    const sportIds = (q: string) => searchSports(sports, q).map((d) => d.id)
    for (const [q, id] of [c.synonym, c.name, c.spelling, c.typo]) {
      // «swimming» und «athletics» sind Sportbereiche, der Rest Disziplinen.
      if (id === 'swimming' || id === 'athletics') expect(searchSports(sports, q)[0]?.categoryId, q).toBe(id)
      else expect(sportIds(q).slice(0, 3), q).toContain(id)
    }
    const inCategory = sports.filter((d) => d.categoryId === c.umbrella[1]).map((d) => d.id)
    expect(sportIds(c.umbrella[0]), c.umbrella[0]).toEqual(expect.arrayContaining(inCategory))
    for (const [q, slug] of [c.test, c.category]) {
      expect(searchAll(docs, q).map((h) => h.doc.id), q).toContain(slug)
    }
  })
}

test('Zweitnamen zeigen nur auf Vorhandenes', () => {
  for (const id of Object.keys(DISCIPLINE_SYNONYMS)) expect(DISCIPLINES.some((d) => d.id === id), id).toBe(true)
  for (const slug of Object.keys(TEST_SYNONYMS)) expect(TEST_CATALOG.some((t) => t.slug === slug), slug).toBe(true)
})

test('Vertipper: eng begrenzt', () => {
  expect(isTypo('jduo', 'judo')).toBe(true)
  expect(isTypo('swim', 'slim')).toBe(false)
  expect(isTypo('run', 'rum')).toBe(false)
  expect(isTypo('1500', '1000')).toBe(false)
  expect(searchSports(DISCIPLINES, 'qqqxyz')).toHaveLength(0)
})
