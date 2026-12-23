import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { needsTranslation, textKey } from '../src/domain/libraryI18n'
import { openGuest } from './helpers'

/**
 * Übungstexte beschreiben, was eine Übung trainiert oder verlangt: in keiner Sprache
 * unbelegte Superlative oder Schutzversprechen, und jede Übersetzung ist vorhanden.
 */
const base = new URL('../src/data/library/', import.meta.url)
const json = <T>(p: string) => JSON.parse(readFileSync(new URL(p, base), 'utf8')) as T
const FIELDS = ['steps', 'cues', 'errors', 'muscles', 'abilities', 'sportsNote', 'transfer'] as const

const LANGS = ['de', 'en', 'fr', 'es', 'nl', 'da', 'sv', 'nb']

/** Superlative und Alleinstellungen: in keinem Feld. */
const SUPERLATIVE: Record<string, RegExp> = {
  de: /sicherste|einzige[nr]? (Übung|ausrüstung|gängige|Progression)|(wirksam|effektiv|effizient|spezifisch|vollständig|vielseitig|direkt|anspruchsvoll|intensiv|praktikabel)ste|evidenzstärkst|Königsdisziplin|brückenhaft|energieeffizient|= optimal/i,
  en: /safest|\bonly (exercise|equipment|common|progression|ergometer)|most (effective|efficient|specific|complete|versatile|direct|demanding|intense|practical)|strongest evidence|supreme discipline|= optimal/i,
  fr: /(la|le) plus (sûre?|efficace|spécifique|complet|polyvalent|direct|exigeant|intense|pratique)|\b(le|la) seule? (exercice|progression|ergomètre)|= optimal/i,
  es: /más (segura?|eficaz|eficiente|específic[oa]|complet[oa]|versátil|direct[oa]|exigente|intens[oa]|práctic[oa])|únic[oa] (ejercicio|progresión|ergómetro)|= óptimo/i,
  nl: /veiligste|enige (oefening|progressie|ergometer|gangbare)|(effectief|efficiënt|specifiek|volledig|veelzijdig|direct|veeleisend|intensief|praktisch)ste|= optimaal/i,
  da: /sikreste|eneste (øvelse|progression|ergometer|udstyr)|mest (effektive|specifikke|komplette|alsidige|direkte|krævende|intensive|praktiske|sikre)|= optimalt/i,
  sv: /säkraste|enda (övningen|progressionen|ergometern|utrustningsfria)|mest (effektiva|specifika|kompletta|mångsidiga|direkta|krävande|intensiva|praktiska|säkra)|= optimalt/i,
  nb: /sikreste|eneste (øvelsen|progresjonen|ergometeret|utstyrsfrie)|mest (effektive|spesifikke|komplette|allsidige|direkte|krevende|intensive|praktiske|sikre)|= optimalt/i,
}

/** Schutz- und Risikoversprechen: nicht in den beschreibenden Feldern. Hinweise zur Ausführung bleiben erlaubt. */
const SCHUTZ: Record<string, RegExp> = {
  de: /schützt|Schutzstrategie|prävention|prophylaxe|schonend|senken das Risiko/i,
  en: /protects|\bprevention\b(?! \(anti)|prophylaxis|joint-friendly|lowers? the risk/i,
  fr: /protège|prévention|prophylaxie|ménage les articulations|réduisent le risque/i,
  es: /protege(?!r)|prevención|profilaxis|respetuos[oa] con las articulaciones|reducen el riesgo/i,
  nl: /beschermt|preventie|profylaxe|gewrichtsvriendelijk|verlagen het risico/i,
  da: /beskytter|forebyggelse|skånsom|sænker risikoen/i,
  sv: /skyddar|prevention|förebyggande|skonsam|sänker risken/i,
  nb: /beskytter|forebygging|skånsom|senker risikoen/i,
}
const BESCHREIBEND: readonly string[] = ['muscles', 'abilities', 'sportsNote', 'transfer']

test('Übungstexte: keine unbelegten Superlative, jede Übersetzung vorhanden', () => {
  const befunde: string[] = []
  let exercises = 0
  for (const file of readdirSync(new URL('exerciseTexts/', base))) {
    const category = file.replace('.json', '')
    const texts = json<Record<string, Record<string, string | string[] | undefined>>>(`exerciseTexts/${file}`)
    const tables = Object.fromEntries(LANGS.filter((l) => l !== 'de').map((l) => [l, json<Record<string, string>>(`i18n/${l}/texts_${category}.json`)]))
    for (const [id, x] of Object.entries(texts)) {
      exercises += 1
      for (const field of FIELDS) {
        for (const german of [x[field] ?? []].flat()) {
          for (const lang of LANGS) {
            const text = lang === 'de' || !needsTranslation(german) ? german : tables[lang][textKey(german)]
            if (text === undefined) {
              befunde.push(`${lang} ${id} ${field}: Übersetzung fehlt`)
              continue
            }
            const treffer = text.match(SUPERLATIVE[lang]) ?? (BESCHREIBEND.includes(field) ? text.match(SCHUTZ[lang]) : null)
            if (treffer) befunde.push(`${lang} ${id} ${field}: ${treffer[0]}`)
          }
        }
      }
    }
  }
  expect(exercises).toBe(132)
  expect(befunde).toEqual([])
})

test('Copenhagen-Adduktion: Hebelstufen in jeder Sprache vom kurzen zum langen Hebel', () => {
  const german = json<Record<string, { steps: string[] }>>('exerciseTexts/CORE.json').EX_CORE_112_COPENHAGEN_ADDUKTION.steps[2]
  const order: Record<string, RegExp> = {
    de: /Knie .*→ Unterschenkel → Fuß/, en: /knee .*→ shin → foot/, fr: /genou .*→ tibia → pied/, es: /rodilla .*→ pantorrilla → pie/,
    nl: /knie .*→ onderbeen → voet/, da: /knæ .*→ underben → fod/, sv: /knä .*→ underben → fot/, nb: /kne .*→ legg → fot/,
  }
  for (const lang of LANGS) {
    const text = lang === 'de' ? german : json<Record<string, string>>(`i18n/${lang}/texts_CORE.json`)[textKey(german)]
    expect(text, lang).toMatch(order[lang])
  }
})

test('Schlittensprint: keine Prozentvorgabe für die Last, in keiner Sprache', () => {
  const [german] = json<Record<string, { steps: string[] }>>('exerciseTexts/PLYO.json').EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_.steps
  for (const lang of LANGS) {
    const text = lang === 'de' ? german : json<Record<string, string>>(`i18n/${lang}/texts_PLYO.json`)[textKey(german)]
    expect(text, lang).toBeTruthy()
    expect(text, lang).not.toMatch(/\d/)
  }
})

test('Übungsbild: Dosiszahlen in den häufigen Fehlern sind als eigene Vorgabe gekennzeichnet', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uebungen/EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA')
  await expect(page.getByTestId('ex-dose-note')).toContainText('keine belegte Dosis')
})
