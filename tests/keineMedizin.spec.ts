import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { ADDITION_REASONS } from '../src/data/additionReasons'
import type { ExerciseText } from '../src/domain/libraryTypes'
import { textKey, type LibraryTable } from '../src/domain/libraryI18n'

/**
 * Produktdoktrin: keine medizinische Aussage. Begründungen und Übungstexte
 * empfehlen nichts bei Beschwerden, versprechen keine Vorbeugung und nennen
 * keine Verletzungsursachen. Abbruchzeichen und Technikfehler mit Schmerz
 * (Feld `errors`, `cues`, `steps`) bleiben erlaubt: sie warnen.
 * Fundliste: docs/sprint/KEINE-MEDIZIN.md.
 */
const dir = new URL('../src/data/library/', import.meta.url)
const lies = <T>(p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8')) as T
const bereiche = readdirSync(new URL('exerciseTexts/', dir)).map((f) => f.replace('.json', ''))

/** «Verletzte» und «Verletztentransport» meinen die Last im Einsatz, nicht die Person, die trainiert. */
const VERBOTEN = {
  de: /\breha|rehabilit|präventi|prophyla|vorbeug|verletzung|beschwerde|return.to.sport|rückenschon|gelenkschon|lws-schon|risikoreduk|impingement|gesundheit|therap|\bschützt|schutzstrat|vorgeschichte|kniefreundlich|knie-freundlich|verschleiß|schulter-pflege|gelenkentlast/i,
  en: /\brehab|injury.prevent|preventive|prophyla|\binjur(y|ies)\b|complaints|return.to.sport|joint.friendly|back.friendly|impingement|(?<!Sport )\bhealth\b|therap|protection strategy|protects? the|history of knee|knee-friendly|movement-related wear|shoulder care|spare the joints/i,
  fr: /rééducation|réadaptation|prévention|préventi[fv]|prophyla|blessures?\b(?! à transporter)|douleurs? (de|au|du) dos|conflit sous|\bsanté\b|thérap|protéger|protège|antécédents|respectueux du genou|ménage(r)? les|usure/i,
  es: /rehabilit|prevenci|preventiv|profil[aá]|lesi(ón|ones)\b|\bsalud\b|terap|proteg(?!er el balón)|antecedentes|cuida la|cuidado del hombro|desgaste/i,
  nl: /revalid|preventi|blessure|klachten|gewrichtsvriend|gewrichtsspar|gezondheid|therap|bescherm|voorgeschiedenis|knievriendelijk|slijtage|schouderonderhoud/i,
  sv: /\brehab|prevent|förebygg|\bskador\b|skaderisk|besvär|ledskonsam|\w*hälsa\b|terapi|skydda|bakgrunden|knävänlig|slitage|axelvård/i,
  da: /genoptræning|\brehab|forebyg|\bskader\b|skadesrisiko|\bgener\b|ledskån|sundhed|terapi|beskytte|forhistorien|knævenlig|bevægelsesslid|skulderpleje/i,
  nb: /\brehab|opptrening etter|forebygg|\bskader\b|skaderisiko|plager\b|leddskån|\w*helse\b|terapi|beskytte|forhistorien|knevennlig|slitasje|skulderpleie/i,
} as const
const FELDER = ['abilities', 'sportsNote', 'transfer'] as const

for (const [lang, regel] of Object.entries(VERBOTEN)) {
  test(`${lang}: Fähigkeiten, Sportarten und Transfer der Übungen ohne medizinische Aussage`, () => {
    let gelesen = 0
    for (const b of bereiche) {
      const tabelle = lang === 'de' ? null : lies<LibraryTable>(`i18n/${lang}/texts_${b}.json`)
      for (const [id, x] of Object.entries(lies<Record<string, ExerciseText>>(`exerciseTexts/${b}.json`))) {
        for (const feld of FELDER) {
          if (!x[feld]) continue
          const text = tabelle ? tabelle[textKey(x[feld])] : x[feld]
          expect.soft(text, `${id}.${feld}`).toBeTruthy()
          expect.soft(text, `${id}.${feld}`).not.toMatch(regel)
          gelesen++
        }
      }
    }
    expect(gelesen).toBeGreaterThan(300)
  })
}

test('Begründungen ergänzter Tests empfehlen nichts bei Beschwerden', () => {
  for (const r of Object.values(ADDITION_REASONS)) {
    expect.soft(r.de).not.toMatch(VERBOTEN.de)
    expect.soft(r.en).not.toMatch(VERBOTEN.en)
  }
  expect(ADDITION_REASONS.enduranceWithoutRunning.de).toBe('Ausdauer ohne Laufbelastung.')
})

test('Technikfehler nennen keine Diagnose und kein Vorgehen bei Beschwerden', () => {
  for (const b of bereiche) {
    for (const [id, x] of Object.entries(lies<Record<string, ExerciseText>>(`exerciseTexts/${b}.json`))) {
      expect.soft([...x.steps, x.cues, x.errors].join(' '), id).not.toMatch(/verdacht|impingement|asymmetrie < |bandscheib|meniskus|bei (knie|rücken|schulter)\w*(beschwerden|problem)|nach verletzung|schonung|schonender/i)
    }
  }
})

test('Programmregeln und Testanleitungen ohne Gesundheits- oder Verletzungsaussage', () => {
  const index = lies<{ methodRules: Record<string, unknown>[] }>('programIndex.json')
  for (const r of index.methodRules) {
    expect.soft(`${r.notes ?? ''} ${r.quality_cutoff ?? ''}`, String(r.rule_id)).not.toMatch(VERBOTEN.de)
  }
  expect.soft(JSON.stringify(lies<{ plans: unknown[] }>('programIndex.json').plans)).not.toMatch(VERBOTEN.de)
  for (const datei of ['testProcedure.ts', 'testProcedureLibrary.ts']) {
    const text = readFileSync(new URL(`../src/data/${datei}`, import.meta.url), 'utf8')
    expect.soft(text, datei).not.toMatch(/verletzungsträchtig|Verletzungsprädiktor|where injuries happen|injury predictor/)
  }
})

test('Landungstraining bleibt Pflicht vor Depth Jumps: Trainingsvoraussetzung, keine Gesundheitsaussage', () => {
  const pflicht = { de: /Pflicht-Grundlage/, en: /mandatory foundation/, fr: /base obligatoire/, es: /base obligatoria/, nl: /verplichte basis/, sv: /obligatoriska grunden/, da: /obligatoriske grundlag/, nb: /obligatoriske grunnlaget/ }
  const [, x] = Object.entries(lies<Record<string, ExerciseText>>('exerciseTexts/PLYO.json')).find(([id]) => id.startsWith('EX_PLYO_065_'))!
  for (const [lang, regel] of Object.entries(pflicht)) {
    const text = lang === 'de' ? x.transfer : lies<LibraryTable>(`i18n/${lang}/texts_PLYO.json`)[textKey(x.transfer)]
    expect.soft(text, lang).toMatch(regel)
  }
})
