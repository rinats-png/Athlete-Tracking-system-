import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PROFILE_AXES } from '../src/data/profileAxes'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { groupStats } from '../src/domain/groupStats'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { messung, openStore } from './trainerDemo'
import { SPRACHEN, pruefeUebersetzt, pruefeVerboten, texte } from './streichungen'

/** Testkatalog ohne unbelegte Reih- und Ursachenaussagen; Gruppenauswertung der Kampfsport-Runden. */
const quelle = texte(PROFILE_AXES, TEST_CATALOG)

const lies = (pfad: string) => readFileSync(new URL(`../${pfad}`, import.meta.url), 'utf-8')
const oberflaeche = (sprache: string, key: string): string | undefined => {
  for (const datei of [`${sprache}.extra.json`, `${sprache}.json`]) {
    const wert = key.split('.').reduce<any>((o, k) => o?.[k], JSON.parse(lies(`src/i18n/${datei}`)))
    if (typeof wert === 'string') return wert
  }
  return undefined
}

test('keine der gestrichenen Aussagen steht mehr in einer Sprache', () => {
  pruefeVerboten(quelle, {
    de: ['etablierteste', 'Griffkampfsportarten regelmässig', 'regelmässig die begrenzende Grösse', 'am stärksten auf beide Achsen', 'häufiger als die Steigleistung', 'entscheidet sie über die Zeit', 'die am Berg entscheidet', 'die entscheidende Grösse', 'häufigste Form der Belastung', 'die zentrale Grösse, auf der Strasse', 'gebräuchlichste Distanz', 'am direktesten ab', 'tätigkeitsnächste'],
    en: ['most established sport-specific', 'Regularly limiting in every', 'regularly the limiting quantity', 'more than any other', 'more often than climbing does', 'it decides the time', 'that decides on a climb', 'the decisive quantity', 'most common form of loading', 'central quantity in track', 'The most common distance for', 'closest representation', 'closest load to the actual task'],
    es: ['más establecido', 'en todo deporte de agarre', 'la magnitud limitante en contextos', 'más recurre a ambos ejes', 'con más frecuencia que la subida', 'decide el tiempo', 'que decide en una subida', 'la magnitud decisiva', 'carga más habitual', 'magnitud central en ciclismo', 'distancia más habitual', 'representación más cercana', 'carga más cercana'],
    fr: ['le plus établi', 'tout sport de saisie', 'la grandeur limitante en contexte', 'plus que toute autre', 'plus souvent que la montée', 'qui décide du temps', 'qui décide en montée', 'la grandeur décisive', 'la plus courante', 'grandeur centrale en cyclisme', 'la plus courante pour', 'représentation la plus proche', 'charge la plus proche'],
    nl: ['meest gevestigde', 'elke grappling-sport', 'geregeld de beperkende', 'meer dan elk ander', 'vaker dan het klimmen', 'beslist dat de tijd', 'op een klim beslist', 'de beslissende grootheid', 'meest voorkomende vorm', 'centrale grootheid in het baanwielrennen', 'meest gangbare afstand', 'dichtste benadering', 'dichtst bij de werkelijke'],
    sv: ['mest etablerade', 'i varje greppidrott', 'den begränsande storheten', 'mer än någon annan', 'oftare än stigningarna', 'avgör den tiden', 'avgör i en stigning', 'den avgörande storheten', 'vanligaste belastningsformen', 'centrala storheten i bancykling', 'vanligaste distansen', 'närmaste representationen', 'närmast den faktiska'],
    da: ['mest etablerede', 'i enhver grapplingsport', 'den begrænsende størrelse', 'mere end nogen anden', 'oftere, end stigningen', 'afgør den tiden', 'afgør en stigning', 'den afgørende størrelse', 'hyppigste belastningsform', 'centrale størrelse i banecykling', 'mest brugte distance', 'nærmeste gengivelse', 'tættest på den egentlige'],
    nb: ['mest etablerte', 'i enhver gripeidrett', 'den begrensende størrelsen', 'mer enn noen annen', 'oftere enn klatringen', 'avgjør det tiden', 'avgjør i en stigning', 'den avgjørende størrelsen', 'vanligste belastningsformen', 'sentrale størrelsen i banesykling', 'vanligste distansen', 'nærmeste representasjonen', 'nærmest den faktiske'],
  })
})

test('die neuen Texte sind in allen Sprachen übersetzt', () => {
  pruefeUebersetzt(quelle, [
    'Sportartspezifischer Test im Kampfsport.',
    'Maximale isometrische Griffkraft.',
    'Zusammengesetzte Aufgabe aus Griff-, Rumpf- und Beinarbeit.',
    'Verbindet Schnellkraft mit Kraftausdauer unter hoher Atemlast.',
    'Die exzentrische Seite des Geländelaufs.',
    'Steigleistung in Höhenmetern je Stunde. Sie lässt sich',
    'Höhenmeter je Stunde.',
    'Dauerleistung je Körpergewicht.',
    'Kraft im Verhältnis zum eigenen Körpergewicht.',
    'Zusatzlast je Körpergewicht.',
    'Maximale Leistung über fünf Sekunden aus dem Rollen.',
    'Eine Distanz zur Beurteilung der Grundlagenausdauer im Wasser.',
    'Ziehen einer Last, rückwärts oder am Gurt.',
    'Steigen unter Zusatzlast.',
  ])
})

test('Achsen mit Messwerten statt belegter Achsen; Median-Hinweis ohne Grössenvergleich', () => {
  const belegt = /belegt|evidenced|étayé|onderbouwd|belagd|belagt|dokumentert/i
  const periode = /Trainingsperiode|training block|bloque de entrenamiento|bloc d'entraînement|trainingsblok|träningsblock|træningsblok|treningsblokk/i
  for (const sprache of SPRACHEN) {
    expect.soft(oberflaeche(sprache, 'insights.noFindings'), sprache).toBeTruthy()
    expect.soft(oberflaeche(sprache, 'insights.noFindings'), sprache).not.toMatch(belegt)
    expect.soft(oberflaeche(sprache, 'compare.group.medianHint'), sprache).toBeTruthy()
    expect.soft(oberflaeche(sprache, 'compare.group.medianHint'), sprache).not.toMatch(periode)
  }
})

test('die Datenmenge steht an einer Empfehlung nur einmal', () => {
  expect(lies('src/features/analysis/InsightsPanel.tsx')).toMatch(/emphasisConfidence !== 'low'/)
})

test('Doku und Kommentare: entfernte Zonen und Epley', () => {
  expect(lies('docs/r12/abnahmemappe/formeln.md')).not.toContain('unbelegt und unbenutzt')
  expect(lies('docs/r12/sportwissenschaft.md')).not.toContain('unbelegt und unbenutzt')
  expect(lies('src/lib/metrics/strength.ts')).not.toMatch(/gut belegt|weitesten verbreitet/)
})

const DAY = '2026-05-02'
const runden = (id: string, name: string, zahl: number, score: number): StoredAthlete => {
  const a = emptyAthlete(id) as unknown as StoredAthlete
  const values = { ...Object.fromEntries(Array.from({ length: zahl }, (_, i) => [`round${i + 1}Actions`, score])), roundSeconds: 180, restSeconds: 60 }
  return {
    ...a,
    isSelf: false,
    name,
    profile: { ...a.profile, onboardingCompletedAt: '2026-01-01T00:00:00.000Z' },
    consent: { grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Athlet', forMinor: false, withdrawnAt: null },
    results: [{ ...messung('combat_rounds', values, 0, `r-${id}`), performedAt: `${DAY}T10:00:00.000Z` }],
  }
}
const gruppe = () => [runden('a', 'A', 3, 50), runden('b', 'B', 3, 54), runden('c', 'C', 5, 90)]

test('die Gruppenauswertung nennt die Rundenzahl des Medians, sonst keine', () => {
  expect(groupStats(gruppe(), 'combat_rounds', DAY)).toMatchObject({ measured: 2, otherMethod: 1, rounds: 3 })
  expect(groupStats([], 'combat_rounds', DAY).rounds).toBeNull()
  expect(groupStats([], 'grip_strength', DAY).rounds).toBeNull()
})

test('Testtagbericht: Median mit Rundenzahl, Ausschluss mit Grund', async ({ page }) => {
  const athletes = gruppe()
  const data = {
    ...emptyData(),
    role: 'coach',
    athletes,
    activeAthleteId: 'a',
    testDays: [{ id: 'tag-1', title: 'Runden', plannedOn: DAY, testSlugs: ['combat_rounds'], athleteIds: athletes.map((x) => x.id), createdAt: '2026-04-01T00:00:00.000Z' }],
  } as unknown as StoredData
  await openStore(page, data)
  await page.goto('/trainer/gruppenbericht?testtag=tag-1', { waitUntil: 'domcontentloaded' })
  const station = page.getByTestId('report-station-combat_rounds')
  await expect(station).toContainText('für 3 Runden')
  await expect(station).toContainText('Andere oder fehlende Rundenzahl')
  await expect(station).not.toContainText('Messmethode')
})

test('Sportprofile: Begründungen ergänzter Tests ohne unbelegte Rang- und Ursachenaussagen', () => {
  const text = readFileSync('src/data/additionReasons.ts', 'utf8')
  for (const phrase of ['aussagekräftigere Form', 'die begrenzende Grösse', 'die begrenzende Eigenschaft', 'Abfahrten begrenzend', 'ständig gefordert', 'bestimmend.', 'bestimmende Griffform', 'mit hohem Anteil', 'ermüdet schneller', 'die verbreitetste', 'die einzige Agilitätsprobe', 'entscheidet den Zielsprint', 'zeigt Ermüdung vor', 'genauer als', 'häufiger als', 'die häufigste', 'die eigentliche Aussage', 'das Renntempo bestimmt', 'am nächsten kommt', 'hundertfach', 'hunderte Male']) expect(text, phrase).not.toContain(phrase)
})

test('Achsen mit Messwerten heissen nicht «belegt» (Balance, Stärken)', () => {
  const words = { de: 'belegte Achsen', en: 'evidenced axes', fr: 'axes étayés', nl: 'onderbouwde assen', sv: 'belagda axlar', da: 'belagte akser', nb: 'belagte akser' }
  for (const [lang, word] of Object.entries(words)) {
    const extra = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    const base = JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8'))
    const find = (o: Record<string, unknown>, key: string): string[] => Object.entries(o).flatMap(([k, v]) => (k === key ? [String(v)] : v && typeof v === 'object' ? find(v as Record<string, unknown>, key) : []))
    // Die Ausgewogenheit ist samt Leertext entfallen (Betreiberentscheid 03).
    expect([...find(base, 'balanceTooFew'), ...find(extra, 'balanceTooFew')], lang).toEqual([])
    const texts = find(base, 'noStrengths')
    expect(texts, lang).toHaveLength(1)
    for (const text of texts) expect(text, lang).not.toContain(word)
  }
})
