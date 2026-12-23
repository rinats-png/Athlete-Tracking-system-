import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

/**
 * Vorschläge 50 und 51: Die Analyse nennt die Datenmenge, keine Belegstärke,
 * und behauptet nichts darüber, was der Testabstand bewirkt.
 */

const SPRACHEN = {
  de: { nurEine: 'bisher nur eine Messung', regel: 'ohne Studienquelle', streuung: 'Messstreuung' },
  en: { nurEine: 'only one measurement so far', regel: 'without a study source', streuung: 'measurement spread' },
  es: { nurEine: 'solo una medición hasta ahora', regel: 'sin fuente de estudio', streuung: 'dispersión de la medición' },
  fr: { nurEine: 'une seule mesure à ce jour', regel: 'sans source scientifique', streuung: 'dispersion de mesure' },
  nl: { nurEine: 'tot nu toe slechts één meting', regel: 'zonder studiebron', streuung: 'meetspreiding' },
  sv: { nurEine: 'hittills bara en mätning', regel: 'utan studiekälla', streuung: 'mätspridningen' },
  da: { nurEine: 'kun én måling indtil videre', regel: 'uden studiekilde', streuung: 'målespredningen' },
  nb: { nurEine: 'bare én måling så langt', regel: 'uten studiekilde', streuung: 'målespredningen' },
}

const BELEGT = /belegt|evidenced|fundamentad|étayé|onderbouwd|belagt|underbygget|dokumentert|dokumenteret/i

interface Texte {
  staerken: { methode: string }
  insights: { evidence: Record<string, string>; findingsMethod: string; nextBasis: { last_assessment: string } }
  emphasis: { confidence: Record<string, string> }
}

/** Beide Dateien einer Sprache zusammen, wie die App sie lädt. */
function texte(sprache: string): Texte {
  const lies = (name: string) => JSON.parse(readFileSync(new URL(`../src/i18n/${name}.json`, import.meta.url), 'utf-8')) as Partial<Texte>
  const [kern, extra] = [lies(sprache), lies(`${sprache}.extra`)]
  return { staerken: (extra as Texte).staerken, insights: extra.insights!, emphasis: { confidence: { ...kern.emphasis?.confidence, ...extra.emphasis?.confidence } } }
}

test('keine Sprache nennt eine Achse oder einen Schwerpunkt «belegt»', () => {
  for (const [sprache, s] of Object.entries(SPRACHEN)) {
    const t = texte(sprache)
    expect.soft(t.insights.evidence, sprache).toEqual({ weak: s.nurEine })
    for (const stufe of Object.values(t.emphasis.confidence)) expect.soft(stufe, sprache).not.toMatch(BELEGT)
  }
})

test('die Schwelle für Achsen heisst KYDON-Regel, der Testabstand verspricht nichts', () => {
  for (const [sprache, s] of Object.entries(SPRACHEN)) {
    const { insights, staerken } = texte(sprache)
    // Der Achsenvergleich ist gestrichen; die verbliebene KYDON-Grenze steht in der Methodenzeile der Stärken.
    expect.soft(staerken.methode, sprache).toContain('KYDON')
    expect.soft(staerken.methode, sprache).toContain(s.regel)
    expect.soft(insights.nextBasis.last_assessment, sprache).not.toContain(s.streuung)
  }
})
