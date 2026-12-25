import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

/** Texte nach der Gegenprüfung: sie müssen auch dann stimmen, wenn die jüngste Messung andere Vorgaben hat. */
const SOLL = {
  de: { tage: "an verschiedenen Tagen", gleich: "mit gleichen Vorgaben", ohne: "noch kein Vergleich mit gleichen Vorgaben", brick: "Brick (nur bei genau 5 km Lauf): ", nur: "Verglichen werden nur Messungen mit gleichen Vorgaben.", block: "letzte 4 Wochen: kein erkennbarer Unterschied zu den 4 davor", median: "auf dieselbe Seite vom Median der früheren (ohne diese beiden) abweichen.", runden: "mit gleichen Vorgaben und nur, wenn die beiden jüngsten auf derselben Seite abweichen, um mehr als deine übliche Schwankung." },
  en: { tage: "on different days", gleich: "with the same settings", ohne: "no comparison with the same settings yet", brick: "Brick (only with a run of exactly 5 km): ", nur: "Only measurements with the same settings are compared.", block: "last 4 weeks: no detectable difference from the 4 before", median: "deviate in the same direction from the median of the earlier ones (without these two).", runden: "with the same settings, and only if the two latest deviate in the same direction by more than your usual variation." },
  es: { tage: "en días distintos", gleich: "con las mismas condiciones", ohne: "aún sin comparación con las mismas condiciones", brick: "Brick (solo con una carrera de exactamente 5 km): ", nur: "Solo se comparan mediciones con las mismas condiciones.", block: "últimas 4 semanas: ninguna diferencia apreciable con las 4 anteriores", median: "se desvían hacia el mismo lado de la mediana de las anteriores (sin esas dos).", runden: "con las mismas condiciones y solo si las dos más recientes se desvían hacia el mismo lado más que tu variación habitual." },
  fr: { tage: "à des jours différents", gleich: "dans les mêmes conditions", ohne: "pas encore de comparaison dans les mêmes conditions", brick: "Enchaînement (uniquement avec exactement 5 km de course) : ", nur: "Seules les mesures réalisées dans les mêmes conditions sont comparées.", block: "4 dernières semaines : aucune différence perceptible avec les 4 précédentes", median: "s’écartent du même côté de la médiane des précédentes (sans ces deux-là).", runden: "dans les mêmes conditions et seulement si les deux plus récentes s’écartent du même côté de plus que ta variation habituelle." },
  nl: { tage: "op verschillende dagen", gleich: "met dezelfde instellingen", ohne: "nog geen vergelijking met dezelfde instellingen", brick: "Brick (alleen bij precies 5 km lopen): ", nur: "Alleen metingen met dezelfde instellingen worden vergeleken.", block: "laatste 4 weken: geen herkenbaar verschil met de 4 ervoor", median: "naar dezelfde kant afwijken van de mediaan van de eerdere (zonder deze twee).", runden: "met dezelfde instellingen en alleen als de twee meest recente naar dezelfde kant afwijken, meer dan je gebruikelijke schommeling." },
  sv: { tage: "på olika dagar", gleich: "med samma förutsättningar", ohne: "ingen jämförelse med samma förutsättningar än", brick: "Brick (bara vid exakt 5 km löpning): ", nur: "Bara mätningar med samma förutsättningar jämförs.", block: "senaste 4 veckorna: ingen urskiljbar skillnad mot de 4 innan", median: "avviker åt samma håll från medianen för de tidigare (utan dessa två).", runden: "med samma förutsättningar och bara om de två senaste avviker åt samma håll, mer än din vanliga variation." },
  da: { tage: "på forskellige dage", gleich: "med samme forudsætninger", ohne: "endnu ingen sammenligning med samme forudsætninger", brick: "Brick (kun ved præcis 5 km løb): ", nur: "Kun målinger med samme forudsætninger sammenlignes.", block: "seneste 4 uger: ingen påviselig forskel til de 4 før", median: "afviger til samme side fra medianen af de tidligere (uden disse to).", runden: "med samme forudsætninger og kun, hvis de to seneste afviger til samme side, mere end din sædvanlige variation." },
  nb: { tage: "på ulike dager", gleich: "med samme forutsetninger", ohne: "ingen sammenligning med samme forutsetninger ennå", brick: "Brick (bare ved nøyaktig 5 km løp): ", nur: "Bare målinger med samme forutsetninger sammenlignes.", block: "siste 4 uker: ingen påviselig forskjell fra de 4 før", median: "avviker til samme side fra medianen av de tidligere (uten disse to).", runden: "med samme forutsetninger og bare hvis de to siste avviker til samme side, mer enn din vanlige variasjon." },
}

const read = (f: string) => JSON.parse(readFileSync(`src/i18n/${f}.json`, 'utf8'))

for (const [lang, soll] of Object.entries(SOLL)) {
  test(`${lang}: Vergleichstexte nennen gleiche Vorgaben, statt «erste Simulation» zu behaupten`, () => {
    const { hyrox, verdict } = read(`${lang}.extra`).sportAnalysis
    expect(verdict.no_history).toBe(soll.ohne)
    const zeilen = Object.entries(hyrox as Record<string, string>).filter(([k]) => k.startsWith('of_'))
    expect(zeilen.length).toBeGreaterThan(1)
    for (const [key, text] of zeilen) expect(text, key).toContain(soll.gleich)
  })

  test(`${lang}: Blockvergleich nennt zwei Tage im jüngsten Block und etwa 3 %`, () => {
    // Der Bereich liegt im nachgeladenen Teil der Sprachdatei.
    const { best } = read(`${lang}.extra`).training
    expect(best.block.within_noise).toBe(soll.block)
    expect(best.why).toContain('3 %')
  })

  test(`${lang}: Sportanalyse nennt den Bezug, ohne Untergrenze in Prozentpunkten`, () => {
    const { hyrox, combat } = read(`${lang}.extra`).sportAnalysis
    expect(hyrox.method).toContain(soll.median)
    expect(combat.method).toContain(soll.runden)
    // Lauf- und Rundenabfall haben keine gesetzte Untergrenze mehr; die 3 % gelten nur für Stationen.
    for (const text of [hyrox.method, combat.method]) expect(text).not.toMatch(/3 (Prozentpunkt|percentage point|puntos porcentuales|points de pourcentage|procentpunt|procentenhet|procentpoint|prosentpoeng)/)
    expect(hyrox.method).toContain('3 %')
    // Gezählt werden Tage, nicht Messungen.
    for (const text of [hyrox.method, combat.method]) expect(text).toContain(soll.tage)
  })
}
