import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

/** Vorschlag 174: Das Muster der Gruppe ist eine Zählung, keine Aussage über das Programm. */

const SPRACHEN = {
  de: ['Aussage über das Programm', 'KYDON-Regel, nicht wissenschaftlich geprüft:'],
  en: ['statement about the programme', 'KYDON rule, not scientifically reviewed:'],
  es: ['afirmación sobre el programa', 'Regla de KYDON, sin revisión científica:'],
  fr: ['affirmation sur le programme', 'Règle KYDON, non vérifiée scientifiquement :'],
  nl: ['uitspraak over het programma', 'KYDON-regel, niet wetenschappelijk getoetst:'],
  sv: ['utsaga om programmet', 'KYDON-regel, inte vetenskapligt granskad:'],
  da: ['udsagn om programmet', 'KYDON-regel, ikke videnskabeligt efterprøvet:'],
  nb: ['utsagn om programmet', 'KYDON-regel, ikke vitenskapelig vurdert:'],
}

test('keine Sprache liest aus dem Muster etwas über das Programm, die Schwelle heisst KYDON-Regel', () => {
  for (const [sprache, [behauptung, regel]] of Object.entries(SPRACHEN)) {
    const datei = new URL(`../src/i18n/${sprache}.extra.json`, import.meta.url)
    const { heatmap } = (JSON.parse(readFileSync(datei, 'utf-8')) as { coachDash: { heatmap: { patternBody: string; method: string } } }).coachDash
    expect.soft(heatmap.patternBody, sprache).not.toContain(behauptung)
    expect.soft(heatmap.method, sprache).toContain(regel)
  }
})
