import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { PROFILE_AXES } from '../src/data/profileAxes'
import { RATIONALE_BY_ID } from '../src/data/sportRationale'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { openDemo } from './helpers'
import { SPRACHEN, pruefeUebersetzt, pruefeVerboten, texte } from './streichungen'

/** Sportart-Texte ohne unbelegte Ursachen und Superlative (Vorschläge 2, 23, 81, 82). */
const quelle = texte(RATIONALE_BY_ID, PROFILE_AXES, TEST_CATALOG)

test('keine der gestrichenen Aussagen steht mehr in einer Sprache', () => {
  pruefeVerboten(quelle, {
    de: ["deutlicher als jeder physiologische Wert", "aussagekräftigste Einzelzahl", 'ungewöhnlich gut zugänglich', 'einzige Ausdauersportart', 'leistungsbegrenzend, nicht die Spitzenkraft', 'stärker als die einzelne Schlagkraft', 'belastbarsten Referenzwerte', 'meisten Läufe entschieden', 'am schnellsten zeigt', 'meist ein Schwellenproblem', 'Die 10-km-Zeit sagt die Halbmarathonzeit nur so gut', 'am wenigsten von allen Laufdistanzen', 'schwacher Prädiktor', 'Maximaltests sagen wenig', 'reinste Schwellenprüfung', 'einzigen relevanten Grössen', 'begrenzen früher als die Ausdauer', 'am wenigsten aussagekräftige Testart', 'weil sie im Zweikampf zuerst nachlässt', 'entscheidet sie die letzten Minuten', 'aussagekräftiger als jeder Maximalwert', 'durchgehend nahe der Schwelle', 'diagnostische Kernfrage ist die Laufleistung', 'mehr über die Dauerbelastbarkeit als jeder Maximalwert'],
    en: ["more sharply than any physiological value", "single most informative number", 'unusually accessible', 'The one endurance sport', 'limit performance, not peak force', 'more than single-punch force', 'most robust reference values', 'where most races are decided', 'base work shows up fastest', 'usually has a threshold problem', 'predicts the half only as far', 'less than at any other running distance', 'weak predictor', 'Maximal tests say little', 'purest threshold test', 'only relevant quantities', 'limit before endurance does', 'least informative kind of test', 'first thing to fade', 'decides the final minutes', 'more telling than any maximal value', 'near threshold throughout', 'question is running performance after the bike', 'more about durability than any maximal value'],
    es: ["con más nitidez que cualquier valor fisiológico", "La longitud de brazada es la cifra más informativa", 'inusualmente accesible', 'El único deporte de resistencia', 'no la fuerza pico', 'más que la fuerza de un solo golpe', 'valores de referencia más robustos', 'se deciden la mayoría', 'trabajo de base se nota antes', 'un problema de umbral', 'mientras aguante la economía', 'menos que en cualquier otra distancia', 'predictor débil', 'Los tests máximos dicen poco', 'más puro del ciclismo', 'únicas magnitudes relevantes', 'limitan antes que la resistencia', 'menos informativo', 'lo primero que decae', 'deportes de agarre decide', 'dice más que cualquier valor máximo', 'cerca del umbral todo el tiempo', 'es el rendimiento de carrera tras la bici', 'más sobre la durabilidad que cualquier valor máximo'],
    fr: ["plus nettement que toute valeur physiologique", "le chiffre le plus informatif", 'exceptionnellement accessible', "Le seul sport d'endurance", 'pas la force pic', "davantage que la force d'un coup", 'les plus robustes en population', 'se décident la plupart', 'se voit le plus vite', 'un problème de seuil', "tant que l'économie tient", 'moins que sur toute autre distance', 'faible prédicteur', 'Les tests maximaux disent peu', 'le plus pur en cyclisme', 'les seules grandeurs pertinentes', "limitent avant l'endurance", 'la moins informative', 'la première à céder', 'de saisie, elle décide', 'plus parlante que toute valeur maximale', 'près du seuil du début à la fin', 'centrale est la performance en course', 'en dit plus sur l\'endurance longue que toute valeur maximale'],
    nl: ["scherper dan welke fysiologische waarde", "Slaglengte is het meest informatieve getal", 'ongewoon toegankelijk', 'De enige duursport', 'niet de piekkracht', 'meer dan de kracht van één stoot', 'meest robuuste referentiewaarden', 'de meeste races worden beslist', 'het snelst zichtbaar', 'een drempelprobleem', 'zolang de economie standhoudt', 'dan op elke andere loopafstand', 'zwakke voorspeller', 'Maximaaltests zeggen weinig', 'zuiverste drempeltest', 'enige relevante grootheden', 'beperken eerder dan het uithoudingsvermogen', 'minst informatieve soort test', 'als eerste wegzakt', 'beslist die de laatste minuten', 'zegt die meer dan welke maximaalwaarde', 'vrijwel de hele tijd nabij de drempel', 'kernvraag is de loopprestatie', 'meer over duurzaamheid dan welke maximaalwaarde'],
    sv: ["skarpare än något fysiologiskt värde", "den enskilt mest informativa siffran", 'ovanligt tillgängligt', 'enda uthållighetsidrotten', 'inte toppkraften', 'mer än kraften i ett enskilt slag', 'mest robusta referensvärdena', 'de flesta loppen avgörs', 'grundarbetet syns snabbast', 'ett tröskelproblem', 'så långt som ekonomin håller', 'än på någon annan löpdistans', 'svag prediktor', 'Maxtester säger lite', 'renaste tröskeltestet', 'enda relevanta storheterna', 'begränsar före uthålligheten', 'minst informativa testtypen', 'det första som viker', 'avgör den de sista minuterna', 'mer talande än något maxvärde', 'nära tröskeln hela vägen', 'frågan är löpprestationen', 'mer om hållbarhet än något maxvärde'],
    da: ["skarpere end nogen fysiologisk værdi", "det enkelttal, der siger mest", 'usædvanligt tilgængeligt', 'Den ene udholdenhedssport', 'ikke maksimal kraft', 'mere end kraften i det enkelte slag', 'mest robuste referenceværdier', 'de fleste løb afgøres', 'grundarbejde viser sig hurtigst', 'et tærskelproblem', 'så langt, som økonomien holder', 'end på nogen anden løbedistance', 'svag prædiktor', 'Maksimaltests siger lidt', 'reneste tærskeltest', 'eneste relevante størrelser', 'begrænser, før udholdenheden gør', 'mindst sigende testtype', 'den første, der svigter', 'afgør den de sidste minutter', 'mere sigende end nogen maksimalværdi', 'nær tærsklen hele vejen', 'spørgsmål er løbepræstationen', 'mere om holdbarhed end nogen maksimalværdi'],
    nb: ["skarpere enn noen fysiologisk verdi", "det mest informative enkelttallet", 'uvanlig tilgjengelig', 'Den ene utholdenhetsidretten', 'ikke toppkraft', 'mer enn kraften i enkeltslag', 'mest robuste referanseverdiene', 'de fleste løp avgjøres', 'grunnlagsarbeid viser seg raskest', 'et terskelproblem', 'så langt økonomien holder', 'enn på noen annen løpsdistanse', 'svak prediktor', 'Maksimaltester sier lite', 'reneste terskeltesten', 'eneste relevante størrelsene', 'begrenser før utholdenheten', 'minst informative testtypen', 'det første som svikter', 'avgjør den de siste minuttene', 'mer talende enn noen maksimalverdi', 'nær terskel hele veien', 'spørsmålet er løpsprestasjon', 'mer om holdbarhet enn noen maksimalverdi'],
  })
})

test('die neuen Texte sind in allen Sprachen übersetzt', () => {
  pruefeUebersetzt(quelle, [
    'Die Standardisierung macht das Format diagnostisch gut zugänglich.',
    'Die Leistung lässt sich direkt in Watt messen.',
    'Griffkraft und isometrische Haltearbeit gehören deshalb ins Profil.',
    'Im Vordergrund stehen die Schlagfrequenz',
    'Getestet werden vier Grundgrössen',
    'Die Griffkraft gehört deshalb ins Profil.',
    'lang genug für einen deutlichen Schwellenanteil.',
    'Nahe an der Schwelle über die volle Distanz.',
    'Die 10-km-Zeit sagt die Halbmarathonzeit nur ungefähr voraus.',
    'Körperzusammensetzung und Renneinteilung wirken zusammen.',
    'exzentrische Arbeit und Rumpfstabilität.',
    'Wirkungsgrad bei niedriger Intensität',
    'Im Vordergrund steht die haltbare Leistung.',
    'Im Vordergrund stehen Spitzenleistung und ihre Wiederholbarkeit.',
    'Im Vordergrund stehen Kraftausdauer des Oberkörpers und Rumpfarbeit.',
    'Wirkungsgrad bei submaximaler Intensität',
    'Dazu kommt die Griffkraft.',
    'Griffkraft je Körpergewicht.',
    'Anstieg der Herzfrequenz bei gleichbleibendem Tempo.',
    'fallen die Wechsel anteilig stärker ins Gewicht.',
    'Drei getrennte Bestzeiten zeigen nicht',
    'Zuglänge und Zugfrequenz gehören hier neben die Ausdauerwerte.',
    'Zuglänge gehört deshalb neben die Zeit.',
    'Der Anstieg der Herzfrequenz bei gleichbleibendem Tempo.',
  ])
})

test('die Einschätzung ist in allen Sprachen gekennzeichnet', () => {
  for (const sprache of SPRACHEN) {
    const text = JSON.parse(readFileSync(new URL(`../src/i18n/${sprache}.json`, import.meta.url), 'utf-8'))
    expect(text.sport.rationaleNote, sprache).toContain('KYDON')
  }
  for (const datei of ['diagnostics/SportScreen', 'diagnostics/BatteryScreen', 'assessments/AssessmentCreateScreen', 'tests/TestCatalogScreen']) {
    const code = readFileSync(new URL(`../src/features/${datei}.tsx`, import.meta.url), 'utf-8')
    expect(code, datei).toContain('useRationale')
    expect(code, `${datei}: nur über den Helfer`).not.toContain('rationaleFor')
  }
})

test('die Sportseite zeigt den Hinweis unter der Begründung', async ({ page }) => {
  await openDemo(page)
  await page.goto('/sport/half_marathon', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Mehr dazu' }).first().click()
  await expect(page.getByText(/nur ungefähr voraus\. Einschätzung von KYDON, nicht wissenschaftlich geprüft\./)).toBeVisible()
})
