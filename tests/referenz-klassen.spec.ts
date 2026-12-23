import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { TFunction } from 'i18next'
import { BASIS_REFERENCES } from '../src/data/referencesBase'
import { REFERENZBASIS } from '../src/data/referenceBase'
import type { ReferenceEntry } from '../src/data/referenceModel'
import { compareToEntry, REFERENCES } from '../src/data/references'
import { getTest } from '../src/data/testCatalog'
import { kindOfEntry } from '../src/domain/evaluation'
import { shownOf } from '../src/domain/groupSize'
import { attemptsDiffer } from '../src/domain/protocolDeviation'
import { rankShort, shownRank } from '../src/domain/rankDisplay'
import { cites, isModelled, isSimulated } from '../src/domain/referenceClass'
import { standingText } from '../src/features/shared/BenchmarkRow'
import { openGuest } from './helpers'

/**
 * Entscheidungen 02 bis 05 und 25 des Betreibers vom 23.12.2026
 * (docs/masterauftraege/09-BETREIBERENTSCHEIDUNGEN-2312-1300.md).
 */

const de = JSON.parse(readFileSync('src/i18n/de.extra.json', 'utf8'))
const kern = JSON.parse(readFileSync('src/i18n/de.json', 'utf8'))
const t = ((key: string, werte: Record<string, unknown> = {}) => {
  const lies = (o: unknown) => key.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], o)
  const text = (lies(de) ?? lies(kern)) as string
  if (typeof text !== 'string') throw new Error(`Text fehlt: ${key}`)
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => String(werte[k]))
}) as unknown as TFunction

const gruppeVon = new Map(REFERENZBASIS.eintraege.map((e) => [e.id, e.gruppe.id]))
const von = (gruppe: string) => BASIS_REFERENCES.filter((e) => gruppeVon.get(e.id!) === gruppe)
const richtung = (e: ReferenceEntry) => e.direction ?? getTest(e.testSlug)!.direction
/** Unter, auf und zwischen allen Marken. */
const probe = (e: ReferenceEntry) => {
  const w = [...e.values!].sort((a, b) => a - b)
  return [w[0] * 0.9, ...w.flatMap((x, i) => (i + 1 < w.length ? [x, x + (w[i + 1] - x) * 0.37] : [x])), w[w.length - 1] * 1.1]
}

test('02: kein Text nennt einen Rang, den die Quelle nicht als Marke hat', () => {
  for (const e of REFERENCES.filter((x) => x.method === 'percentiles')) {
    const marken = new Set([25, 50, 75, ...(e.percentileAnchors ?? [])])
    for (const wert of probe(e)) {
      const c = compareToEntry(e, wert, richtung(e))
      const text = `${standingText(c, t, 'de')} ${rankShort(c) ?? ''}`
      for (const [, a, b] of text.matchAll(/(?:Perzentil |P)([\d.,]+)(?: und ([\d.,]+))?/g)) {
        for (const zahl of [a, b]) if (zahl) expect(marken.has(Number(zahl)), `${e.id} ${wert}: ${text}`).toBe(true)
      }
      const { range } = shownRank(c)
      if (range?.from != null && range.to != null) expect(range.to, e.id).toBeGreaterThan(range.from)
    }
  }
})

test('03: Viertel nur im Wettkampffeld ab 120 Personen, nie das falsche, an der Grenze beide', () => {
  const mitWort = new Set<string>()
  for (const e of REFERENCES) {
    const s = shownOf(e)!
    const quartil = (p: number) => e.values![e.percentileAnchors!.indexOf(p)]
    for (const wert of e.values ? probe(e) : [e.mean ?? e.median ?? 1]) {
      const { quarters } = shownRank(compareToEntry(e, wert, richtung(e)))
      if (!quarters.length) continue
      mitWort.add(e.fieldRanking ? 'feld' : gruppeVon.get(e.id!)!)
      expect(s.persons, e.id).toBeGreaterThanOrEqual(120)
      const soll = wert >= quartil(75) ? 4 : wert >= quartil(50) ? 3 : wert >= quartil(25) ? 2 : 1
      expect(quarters, `${e.id} ${wert}`).toContain(soll)
    }
    if (!mitWort.has(e.fieldRanking ? 'feld' : gruppeVon.get(e.id!)!)) continue
    // Genau auf einer Grenze steht nie ein einzelnes Viertel.
    if (s.percentiles.length) for (const p of [25, 50, 75]) expect(shownRank(compareToEntry(e, quartil(p), richtung(e))).quarters.length, `${e.id} P${p}`).not.toBe(1)
  }
  expect([...mitWort].sort()).toEqual(['feld'])
})

test('03: die Grenzzonen passen zu den unabhängig gerechneten Bereichen', () => {
  // Unabhängige Bereiche P25, P50, P75 (cloud/s-quartile a788268c, quartilpruefung.json), Frauen; dort aus den gedruckten Nachbarperzentilen.
  const soll: Record<string, [number, number][]> = {
    'griff-genofit-female-18-29': [[27.53, 28.66], [31, 32.03], [34.52, 35.8]],
    'griff-genofit-female-30-39': [[28.21, 29.08], [31.78, 32.6], [35.14, 36.02]],
    'griff-genofit-female-40-49': [[28.07, 28.8], [31.36, 32.05], [34.69, 35.49]],
    'griff-genofit-female-50-59': [[25.81, 26.51], [29.06, 29.73], [32.2, 32.95]],
  }
  for (const [id, zonen] of Object.entries(soll)) {
    const e = REFERENCES.find((x) => x.id === id)!
    // Die Zone selbst hängt nicht an den Viertelworten; nur fürs Zählen gilt die Gruppe hier als Feld.
    const viertel = (kg: number) => shownRank(compareToEntry({ ...e, fieldRanking: true }, kg, 'higher_is_better')).quarters
    zonen.forEach(([a, b], i) => {
      // 0,02 kg Spielraum für das Runden dort.
      for (const kg of [a + 0.02, b - 0.02]) expect(viertel(kg), `${id} ${kg}`).toEqual([i + 1, i + 2])
      expect(viertel(a - 0.02), `${id} unter ${a}`).toEqual([i + 1])
      expect(viertel(b + 0.02), `${id} über ${b}`).toEqual([i + 2])
    })
  }
})

test('03: der Text an der Grenze nennt beide Viertel und die Personenzahl', () => {
  const e = REFERENCES.find((x) => x.fieldRanking && shownOf(x)?.tier === 'quartiles')!
  const p75 = e.values![e.percentileAnchors!.indexOf(75)]
  expect(standingText(compareToEntry(e, p75, richtung(e)), t, 'de')).toBe(`Zwischen zweitem Viertel von oben und oberstem Viertel. Mit ${shownOf(e)!.persons} Personen lässt sich das nicht genauer sagen.`)
})

test('04: Pratt ist Orientierung mit belegtem Bereich, ohne Viertelwort: Die Quelle sagt nicht, wie ihre Tabelle entstand', () => {
  const pratt = von('griff_stehend_irland')
  expect(pratt).toHaveLength(12)
  for (const e of pratt) {
    expect(kindOfEntry(e), e.id).toBe('orientation')
    for (const wert of probe(e)) {
      const c = compareToEntry(e, wert, 'higher_is_better')
      expect(c.percentile, e.id).toBeNull()
      expect(shownRank(c).quarters, e.id).toEqual([])
      expect(standingText(c, t, 'de'), e.id).toMatch(/Perzentil .*Orientierung/)
    }
  }
})

test('05: modellierte Werte sind eine eigene Art, nie Norm, nie empirisch, nie mit Viertel', () => {
  const gruppen = ['gb_bevoelkerung', 'international_bevoelkerung', 'vo2_fahrrad', 'bronco_super_rugby', 'plank_formfehler']
  for (const g of gruppen) for (const e of von(g)) {
    expect(kindOfEntry(e), e.id).toBe('modelled')
    // Auch ein Kennzeichen «Norm» der Quelle ändert daran nichts.
    expect(kindOfEntry({ ...e, normative: true, orientationOnly: false, quality: 'A' }), e.id).toBe('modelled')
    const text = standingText(compareToEntry(e, (e.values?.[3] ?? e.median!) * 1.01, richtung(e)), t, 'de')
    if (shownOf(e)!.persons >= 50) expect(text, e.id).toContain('modellierte Referenz')
  }
  const sichtbar = new Set(REFERENCES.filter((e) => isModelled(e)).map((e) => gruppeVon.get(e.id!)))
  expect([...sichtbar].sort()).toEqual([...gruppen].sort())
  // Tomkinson hat die Einzelwerte simuliert; das steht am Vergleich.
  expect([...new Set(REFERENCES.filter((e) => isSimulated(e)).map((e) => gruppeVon.get(e.id!)))]).toEqual(['international_bevoelkerung'])
  // Jede Gruppe der Basis, deren Beschreibung ein Modell nennt, ist erfasst.
  for (const e of REFERENZBASIS.eintraege) {
    const s = e.statistik
    if (s.art !== 'perzentile' || !(/modell|geglättet|LMS|GAM/i.test(s.beschreibung ?? '') || e.herkunft?.entstehung === 'modelliert')) continue
    expect(isModelled({ source: { study: e.quelle.doi!, n: null, license: 'cc_by' } }), e.gruppe.id).toBe(true)
  }
})

test('25: andere Versuchszahl steht an jeder betroffenen Quelle und nur dort', () => {
  const mit = new Set(REFERENCES.filter((e) => attemptsDiffer(e)).map((e) => gruppeVon.get(e.id!)))
  expect([...mit].sort()).toEqual(['bjj_sprung', 'cmj_matte', 'griff_stehend_irland', 'medball_basketball', 'shuttle55_quebec', 'sj2_fussball', 'sj2_handball', 'sprung_fussball', 'ttest_taekwondo'])
  expect(attemptsDiffer(von('griff_stehend_irland')[0])).toEqual({ source: '2', app: 3 })
  // Wer im Protokollhinweis zwei Versuche nennt, darf hier nicht fehlen.
  for (const e of REFERENCES) if (/zwei (Versuchen?|Sprüngen|Läufen)/.test(e.protocolNote?.de ?? '')) expect(attemptsDiffer(e), e.id).not.toBeNull()
})

test('eine DOI gilt nur ganz: eine längere mit gleichem Anfang erbt nichts', () => {
  const q = (study: string) => ({ source: { study, n: null, license: 'cc_by' as const } })
  expect(cites(q('A (2021), https://doi.org/10.1/abc-5, CC BY'), '10.1/abc-5')).toBe(true)
  expect(cites(q('A, 10.1/abc-5.'), '10.1/abc-5')).toBe(true)
  for (const d of ['10.1/abc-51', '10.1/abc-5-2', '10.1/abc-5.1']) expect(cites(q(d), '10.1/abc-5'), d).toBe(false)
})

const griff = (posture: number, kg: number) => ({
  id: 'griff', testSlug: 'grip_strength', performedAt: '2026-03-01T11:00:00.000Z', createdAt: '2026-03-01T11:00:00.000Z', values: { gripKg: kg, gripLeftKg: kg, posture },
  metrics: { gripKg: kg, gripLeftKg: kg, grip_mean_kg: kg }, score: kg, attempts: [], attemptSelection: null, bodyWeightKg: 80, sex: 'male', ageYears: 35,
  protocol: { version: '1.1', method: 'dynamometer', tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
})

for (const { name, posture, kg, klasse, platz } of [
  { name: 'stehend: Orientierung mit Bereich, zwei statt drei Versuche', posture: 3, kg: 60, klasse: null, platz: /^zwischen Perzentil 75 und 90 · .*Orientierung/ },
  { name: 'sitzend: modellierte Referenz, sichtbar getrennt', posture: 1, kg: 49, klasse: 'simulated', platz: /zwischen Perzentil \d+ und \d+ · modellierte Referenz/ },
]) {
  test(`Oberfläche ${name}`, async ({ page }) => {
    await openGuest(page)
    await page.evaluate((r) => {
      const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1991-01-01' })
      store.athletes[0].results = [r]
      localStorage.setItem('kydon.data.v1', JSON.stringify(store))
    }, griff(posture, kg))
    await page.setViewportSize({ width: 320, height: 720 })
    await page.goto('/ergebnis/griff')
    const vergleich = page.getByTestId('result-comparison')
    await expect(vergleich.getByTestId('result-standing')).toHaveText(platz)
    if (klasse) {
      await expect(vergleich.getByTestId('reference-class')).toHaveAttribute('data-class', klasse)
      await expect(vergleich.getByTestId('reference-class')).toBeVisible()
    } else await expect(vergleich.getByTestId('reference-class')).toHaveCount(0)
    await expect(vergleich.getByTestId('attempts-deviation')).toHaveCount(posture === 3 ? 1 : 0)
    // Keine Note: weder Stufe noch einzelner Rang.
    await expect(page.locator('main')).not.toContainText(/P\d+(?![\d–])\b.*Orientierung|≈ ?P/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
}

test('Bericht: modellierte Werte sind gekennzeichnet, keine veralteten Sätze zu «≈» und Platzhaltern', async ({ page }) => {
  await openGuest(page)
  await page.evaluate((r) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1991-01-01' })
    store.athletes[0].results = [r]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, griff(1, 49))
  await page.goto('/bericht')
  await expect(page.getByTestId('report-group-grip_strength')).toContainText('Modellierte Referenz ohne Stufe')
  const seite = page.locator('main')
  await expect(seite).toContainText('Die Referenzwerte stammen aus veröffentlichten Quellen oder Datenbeständen.')
  await expect(seite).not.toContainText(/Mit ≈ gekennzeichnete|vorläufige Platzhalter/)
})

test('die veralteten Sätze fehlen in allen 8 Sprachen', () => {
  for (const lang of ['de', 'en', 'fr', 'es', 'sv', 'da', 'nb', 'nl']) {
    const x = JSON.parse(readFileSync(`src/i18n/${lang}.extra.json`, 'utf8'))
    expect(x.report.methodNorms, lang).not.toContain('≈')
    expect(x.assessments.disclaimer, lang).not.toMatch(/latzhalter|laceholder|rovisoir|rovisional|oorlopig|oreløbig|reliminär/)
    expect(typeof x.report.modelledOnly, lang).toBe('string')
  }
})
