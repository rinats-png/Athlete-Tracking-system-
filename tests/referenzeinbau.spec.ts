import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { REFERENCES, type ReferenceEntry } from '../src/data/references'
import { BINDUNG, readByAi, referencesFromBase } from '../src/data/referencesBase'
import { possibleReferences, profileWouldHelp } from '../src/features/tests/preparation'
import { selectReferences, type RatingGap, type SubjectContext } from '../src/domain/referenceSelection'
import type { PerformanceLevel } from '../src/types/domain'

/**
 * Einbau der Vergleiche aus `docs/forschung` (Protokollabgleich je Quelle in
 * `docs/forschung/EINBAU.md`). Reine Fachlogik, KYDON_NO_SERVER=1 reicht.
 *
 * Je Quelle: passt, falsches Verfahren, falsches Alter/Geschlecht/Niveau,
 * Randwerte, Richtung. Dass die Zahlen stimmen, prüft der erste Block gegen
 * BEIDE Lesungen: das Übernahmeskript noch einmal, und unabhängig davon jede
 * Zahl des Bestands gegen die Dossiertabelle und die Zweitlesung.
 */

const lies = (pfad: string) => readFileSync(new URL(`../docs/forschung/${pfad}`, import.meta.url), 'utf-8')
const eintraege = (praefix: string) => REFERENCES.filter((e) => e.id?.startsWith(praefix))
const regel = (id: string) => REFERENCES.find((e) => e.id === id)!

/** Person mit Hauptsportart und Niveau; alles Weitere über `over`. */
const person = (sport: string | null, niveau: PerformanceLevel | null, ageYears: number | null, over: Partial<SubjectContext> = {}): SubjectContext => ({
  sex: 'male', ageYears, disciplineIds: sport ? [sport] : [],
  mainSport: { disciplineId: sport, performanceLevel: niveau, position: '', weightClass: '' },
  method: null, protocolVersion: null, ...over,
})

/** Kein Vergleich, und zwar aus diesem Grund. */
function keinVergleich(slug: string, values: Record<string, number>, faelle: [string, SubjectContext, RatingGap, Record<string, number>?][]) {
  for (const [was, s, grund, eingaben] of faelle) {
    const sel = selectReferences(slug, { ...values, ...eingaben }, s)
    expect([sel.all.map((c) => c.ruleId), sel.gap], was).toEqual([[], grund])
  }
}

test.describe('Bestand gegen beide Lesungen', () => {
  test('das Übernahmeskript ergibt genau den Bestand', () => {
    const aus = execFileSync(process.execPath, ['scripts/buildReferenceBaseForschung.mjs', '--pruefen'], { encoding: 'utf-8' })
    expect(aus).toMatch(/\d+ Werte in beiden Lesungen gleich/)
  })

  test('jede übernommene Zeile nennt Lizenz, Quelle, Hinweis und den ehrlichen Prüfstand', () => {
    const neu = REFERENZBASIS.eintraege.filter((e) => e.pruefung.leser === 'ki' && !e.herkunft && BINDUNG[e.gruppe.id] !== 'rechte_offen')
    expect(neu.length).toBeGreaterThan(0)
    for (const e of neu) {
      const r = regel(e.id)
      expect(r, `${e.id} ist nicht angebunden`).toBeTruthy()
      expect(r.source.license, e.id).toBe('cc_by')
      expect(r.source.study, e.id).toMatch(/https:\/\/doi\.org\/10\..*CC BY 4\.0$/)
      expect(r.protocolNote?.de.length ?? 0, e.id).toBeGreaterThan(40)
      expect(readByAi(r), e.id).toBe(true)
      expect(e.pruefung.status, e.id).toBe('zweitgelesen_mit_auflage')
      expect(r.testSlug, e.id).not.toBe('*')
    }
  })
})

test.describe('Kraftdreikampf (van den Hoek et al. 2024)', () => {
  const heber = (alter: number | null, over: Partial<SubjectContext> = {}, niveau: PerformanceLevel | null = 'competitive') =>
    person('powerlifting', niveau, alter, { method: 'direct_1rm', protocolVersion: '1.0', ...over })
  const wert = (relative_strength_bw: number) => ({ relative_strength_bw, reps: 1 })

  test('159 Werte stehen so in Dossier und Zweitlesung, drei verdruckte Zellen fehlen, sonst keine', () => {
    const erst = lies('dossiers/C03-kraft-griffkraft.md').split('\n')
    const zweit = JSON.parse(lies('zweitlesung/hoek2024.json')).zeilen as { tabelle: string; geschlecht: string; uebung: string; perzentil: number; klasse: unknown; werte: Record<string, number[]> }[]
    const kdk = eintraege('kdk-')
    expect(kdk).toHaveLength(18)
    const uebung: Record<string, string> = { back_squat_1rm: 'squat', bench_press_1rm: 'bench', deadlift_1rm: 'deadlift' }
    for (const e of kdk) {
      const g = e.sex === 'male' ? 'm' : 'w'
      const zeile = erst.find((z) => z.startsWith(`| ${g} | \`${e.testSlug}\` | ${e.ageMin}–${e.ageMax} |`))!
      const alle = zeile.split('|').slice(4, 13).map((z) => Number(z.trim().replace(',', '.')))
      expect(e.percentileAnchors!.map((p) => alle[p / 10 - 1]), e.id).toEqual(e.values)
      expect([...e.percentileAnchors!, ...(e.withheldAnchors ?? [])].sort((a, b) => a - b), e.id).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90])
      expect(e.percentileAnchors!.map((p) => zweit.find((z) => z.tabelle === (g === 'w' ? 'Table 3' : 'Table 4') && z.klasse == null && z.uebung === uebung[e.testSlug] && z.perzentil === p)!.werte[`${e.ageMin}-${e.ageMax}`][0]), e.id).toEqual(e.values)
    }
    // Der Wert liegt in der Quelle ausserhalb seines eigenen Vertrauensbereichs.
    expect(kdk.filter((e) => e.withheldAnchors).map((e) => [e.id, e.withheldAnchors])).toEqual([
      ['kdk-bench-male-36-59', [20]], ['kdk-deadlift-male-18-35', [30, 70]],
    ])
    expect(kdk.flatMap((e) => e.values!)).toHaveLength(159)
    // Gesperrt oder uneinig: 12–17 und ab 80.
    expect([Math.min(...kdk.map((e) => e.ageMin)), Math.max(...kdk.map((e) => e.ageMax))]).toEqual([18, 79])
  })

  test('Wettkampf-Heber mit direktem Einer bekommt Perzentil und Stufe', () => {
    for (const [slug, uebung] of [['back_squat_1rm', 'squat'], ['bench_press_1rm', 'bench'], ['deadlift_1rm', 'deadlift']]) {
      const { values, percentileAnchors } = regel(`kdk-${uebung}-male-18-35`)
      const median = values![percentileAnchors!.indexOf(50)]
      const sel = selectReferences(slug, wert(median), heber(30))
      expect([sel.primary?.ruleId, sel.primary?.comparison.percentile, sel.primary?.level]).toEqual([`kdk-${uebung}-male-18-35`, 50, 'good'])
      // Mehr ist besser.
      expect(selectReferences(slug, wert(median + 0.1), heber(30)).primary!.comparison.percentile!).toBeGreaterThan(50)
    }
  })

  test('Altersgrenzen und Ränder der Tabelle', () => {
    const wen = (alter: number) => selectReferences('back_squat_1rm', wert(2), heber(alter)).all.map((c) => c.ruleId)
    expect([18, 35, 36, 59, 60, 79].map((a) => wen(a)[0])).toEqual([
      'kdk-squat-male-18-35', 'kdk-squat-male-18-35', 'kdk-squat-male-36-59', 'kdk-squat-male-36-59', 'kdk-squat-male-60-79', 'kdk-squat-male-60-79',
    ])
    const { values } = regel('kdk-squat-male-18-35')
    const sel = (w: number) => selectReferences('back_squat_1rm', wert(w), heber(30))
    expect([sel(values![0]).percentile?.comparison.percentile, sel(values![8]).percentile?.comparison.percentile]).toEqual([10, 90])
    expect([sel(values![8] + 0.01).gap, sel(values![0] - 0.01).gap]).toEqual(['above_range', 'below_range'])
    expect(sel(values![8] + 0.01).all[0].comparison.percentileRange).toEqual({ from: 90, to: null })
  })

  test('kein Vergleich: Verfahren, Wiederholungen, Abweichung, Niveau, Sportart, Alter, Geschlecht', () => {
    keinVergleich('back_squat_1rm', wert(2), [
      ['geschätztes 1RM', heber(30, { method: 'estimated_e1rm' }), 'other_method'],
      ['Verfahren unbekannt', heber(30, { method: null }), 'no_method'],
      ['andere Anleitung', heber(30, { protocolVersion: '9' }), 'other_method'],
      ['drei Wiederholungen', heber(30), 'other_setting', { reps: 3 }],
      ['Abweichung vermerkt', heber(30, { protocolDeviated: true }), 'protocol_deviation'],
      ['Freizeitsport, im Training gehoben', heber(30, {}, 'recreational'), 'other_variant', { liftEvent: 3 }],
      // Ohne Wettkampfniveau bleibt das Wettkampffeld möglich, sobald der Versuch als Wettkampfversuch angegeben ist.
      ['Freizeitsport, Rahmen offen', heber(30, {}, 'recreational'), 'no_variant'],
      ['Niveau fehlt', heber(30, {}, null), 'no_level'],
      ['ohne Geschlecht', heber(30, { sex: null }), 'no_sex'],
      ['ohne Alter', heber(null), 'no_age'],
    ])
    for (const [was, s] of [
      ['12–17', heber(17)], ['ab 80', heber(80)], ['Bevölkerung', person(null, null, 30, { method: 'direct_1rm', protocolVersion: '1.0' })],
      ['Judo', person('judo', 'elite', 30, { method: 'direct_1rm', protocolVersion: '1.0' })],
      ['Dreikampf nur nebenbei', { ...heber(30), disciplineIds: ['judo'], mainSport: { ...heber(30).mainSport!, disciplineId: 'judo' } }],
    ] as [string, SubjectContext][]) expect(selectReferences('back_squat_1rm', wert(2), s).all, was).toEqual([])
  })

  test('verdruckte Zelle: dazwischen nur der Bereich, keine Stufe', () => {
    const { values, percentileAnchors } = regel('kdk-deadlift-male-18-35')
    const bei = (p: number) => values![percentileAnchors!.indexOf(p)]
    const sel = selectReferences('deadlift_1rm', wert((bei(60) + bei(80)) / 2), heber(30))
    expect([sel.gap, sel.primary, sel.all[0].comparison.percentileRange]).toEqual(['range_only', null, { from: 60, to: 80 }])
  })

  test('vor dem Test: möglich, sofern so gemessen wird — und nur, wer etwas davon hat, wird nach Angaben gefragt', () => {
    const liste = REFERENCES.filter((e) => e.testSlug === 'back_squat_1rm')
    const wer = (sport: string, over = {}) => ({ sex: 'male' as const, birthDate: '1996-01-01', disciplineIds: [sport], mainSport: { disciplineId: sport, performanceLevel: 'elite' as const, position: '', weightClass: '' }, ...over })
    expect(possibleReferences(liste, wer('powerlifting'), '2026-06-01').map((e: ReferenceEntry) => e.id)).toEqual(['kdk-squat-male-18-35'])
    // Ohne Wettkampfniveau bleibt nur das Wettkampffeld, sofern der Versuch im Wettkampf stattfindet.
    const hobby = { mainSport: { disciplineId: 'powerlifting', performanceLevel: 'recreational' as const, position: '', weightClass: '' } }
    expect(possibleReferences(liste, wer('powerlifting', hobby), '2026-06-01').map((e: ReferenceEntry) => e.id)).toEqual([
      'opl-back_squat_1rm_male_dreikampf_geprueft-30', 'opl-back_squat_1rm_male_dreikampf_nicht_vermerkt-30',
    ])
    expect(possibleReferences(liste, wer('judo'), '2026-06-01')).toEqual([])
    expect(profileWouldHelp(liste, wer('powerlifting', { sex: null }), '2026-06-01')).toBe(true)
    expect(profileWouldHelp(liste, wer('judo', { sex: null }), '2026-06-01')).toBe(false)
  })
})

test.describe('VO2max gemessen (HUNT3 Laufband, AMCOHF Fahrrad)', () => {
  const VO2 = 'vo2max_ergospirometry'
  const wert = (vo2max_ml_kg_min: number) => ({ vo2max_ml_kg_min })
  const laeufer = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'treadmill', ...over })
  const radler = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'cycle_ergometer', ...over })

  test('Laufband: nur der Abstand zum Mittel, kein Rang und keine Stufe', () => {
    const sel = selectReferences(VO2, wert(54.4 * 1.1), laeufer(25))
    expect([sel.all.map((c) => c.ruleId), sel.primary, sel.percentile, sel.gap]).toEqual([['vo2max-hunt3-male-20-29'], null, null, 'mean_only'])
    const { comparison, level } = sel.all[0]
    expect([Math.round(comparison.percentFromMean!), comparison.percentile, comparison.sdFromMean, level]).toEqual([10, null, null, null])
    // n je Zelle, nie die Gesamtzahl aus dem Titel der Arbeit.
    expect(eintraege('vo2max-hunt3-').map((e) => e.source.n)).not.toContain(3816)
    expect(comparison.entry.source.n).toBe(199)
    expect(comparison.entry.source.study).toContain('Korrektur 2013')
  })

  test('Fahrrad: Perzentil zur Orientierung, gesperrte Zellen fehlen', () => {
    const sel = selectReferences(VO2, wert(36.2), radler(57))
    expect([sel.all[0].ruleId, sel.all[0].comparison.orientationPercentile, sel.primary, sel.gap]).toEqual(['vo2max-amcohf-male-55-59', 50, null, 'orientation_only'])
    const frau = regel('vo2max-amcohf-female-60-64')
    expect([frau.percentileAnchors, frau.withheldAnchors]).toEqual([[3, 10, 25, 50, 90, 97], [75]])
    // Der gesperrte Wert 32,6 läge zwischen P50 und P90: dort steht nur der Bereich.
    expect(selectReferences(VO2, wert(32.6), radler(62, { sex: 'female' })).all[0].comparison.percentileRange).toEqual({ from: 50, to: 90 })
    const mann = regel('vo2max-amcohf-male-70-75')
    expect([mann.percentileAnchors, mann.withheldAnchors]).toEqual([[3, 10, 25, 50, 75, 90], undefined])
  })

  test('Altersgrenzen, Verfahren und fehlende Angaben', () => {
    const wen = (s: SubjectContext) => selectReferences(VO2, wert(40), s).all.map((c) => c.ruleId)[0] ?? null
    expect([19, 20, 69, 70, 90, 91].map((a) => wen(laeufer(a)))).toEqual([
      null, 'vo2max-hunt3-male-20-29', 'vo2max-hunt3-male-60-69', 'vo2max-hunt3-male-70plus', 'vo2max-hunt3-male-70plus', null,
    ])
    expect([54, 55, 75, 76].map((a) => wen(radler(a)))).toEqual([null, 'vo2max-amcohf-male-55-59', 'vo2max-amcohf-male-70-75', null])
    keinVergleich(VO2, wert(40), [
      ['auf dem Fahrrad, 30 Jahre: das Laufband passt nicht', radler(30), 'other_method'],
      ['Verfahren nicht angegeben', laeufer(30, { method: null }), 'no_method'],
      ['Abweichung vermerkt', laeufer(30, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Geschlecht', laeufer(30, { sex: null }), 'no_sex'],
      ['ohne Alter', laeufer(null), 'no_age'],
    ])
    // Laufband und Fahrrad stehen nie nebeneinander.
    expect(selectReferences(VO2, wert(30), radler(65)).all.every((c) => c.ruleId.startsWith('vo2max-amcohf-'))).toBe(true)
    expect(selectReferences(VO2, wert(30), laeufer(65)).all.every((c) => c.ruleId.startsWith('vo2max-hunt3-'))).toBe(true)
  })
})

test.describe('Yo-Yo IR1 (Schmitz et al. 2018)', () => {
  const YY = 'yo_yo_ir1'
  const strecke = { totalDistanceM: 1891 }
  const ids = (s: SubjectContext) => selectReferences(YY, strecke, s).all.map((c) => c.ruleId).sort()

  test('je Sportart und Niveau nur der Abstand zum Mittel', () => {
    const sel = selectReferences(YY, strecke, person('football', 'competitive', 24))
    expect([sel.primary, sel.percentile, sel.gap]).toEqual([null, null, 'mean_only'])
    const national = sel.all.find((c) => c.ruleId === 'yyir1-soccer-sub-elite-male')!
    expect([national.comparison.percentFromMean, national.comparison.percentile, national.comparison.sdFromMean, national.level]).toEqual([0, null, null, null])
    expect(national.comparison.entry.source.n).toBe(802)
    // Wettkampfniveau heisst in KYDON regional oder national: beide Gruppen stehen da, benannt.
    expect(ids(person('football', 'competitive', 24))).toEqual(['yyir1-soccer-amateur-male', 'yyir1-soccer-sub-elite-male'])
    expect(ids(person('football', 'elite', 24))).toEqual(['yyir1-soccer-elite-male', 'yyir1-soccer-top-elite-male'])
    expect(ids(person('football', 'elite', 24, { sex: 'female' }))).toEqual(['yyir1-soccer-sub-elite-elite-female'])
    expect(ids(person('basketball', 'elite', 24))).toEqual(['yyir1-basketball-elite-male'])
    expect(ids(person('basketball', 'elite', 24, { sex: 'female' }))).toEqual(['yyir1-basketball-sub-elite-elite-female'])
    expect(ids(person('handball', 'elite', 24))).toEqual(['yyir1-handball-elite-male'])
  })

  test('Alter 16 bis 39, sonst kein Vergleich', () => {
    expect([15, 16, 39, 40].map((a) => ids(person('handball', 'elite', a)).length)).toEqual([0, 1, 1, 0])
    keinVergleich(YY, strecke, [
      ['Freizeitniveau', person('football', 'recreational', 24), 'other_group'],
      ['Niveau nicht angegeben', person('football', null, 24), 'no_level'],
      ['Basketball unterhalb der Profis: regionale Werte fehlen', person('basketball', 'competitive', 24), 'other_group'],
      ['Handballerinnen: nur zwei Studien', person('handball', 'elite', 24, { sex: 'female' }), 'no_reference'],
      ['Rugby: in der Quelle mit anderen Sportarten vermischt', person('rugby', 'elite', 24), 'no_reference'],
      ['ohne Sportart', person(null, 'elite', 24), 'no_reference'],
      ['ohne Alter', person('football', 'elite', null), 'no_age'],
      ['ohne Geschlecht', person('football', 'elite', 24, { sex: null }), 'no_sex'],
    ])
  })
})

test.describe('Counter Movement Jump (Koivunen Kontaktmatte, Lesinski optisch)', () => {
  const CMJ = 'countermovement_jump'
  const hoehe = (jumpHeightCm: number) => ({ jumpHeightCm })
  const matte = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { method: 'contact_mat', ...over })
  const optisch = (alter: number | null, over: Partial<SubjectContext> = {}) => person('football', 'elite', alter, { method: 'optical_system', ...over })
  const wen = (s: SubjectContext) => selectReferences(CMJ, hoehe(27), s).all.map((c) => c.ruleId)

  test('Kontaktmatte: Erwachsene, nur der Abstand zum Mittel', () => {
    const sel = selectReferences(CMJ, hoehe(34.9 * 0.9), matte(28))
    expect([sel.all.map((c) => c.ruleId), sel.gap]).toEqual([['cmj-koivunen-male-26-30'], 'mean_only'])
    expect([Math.round(sel.all[0].comparison.percentFromMean!), sel.all[0].comparison.percentile, sel.all[0].level]).toEqual([-10, null, null])
    // Bis 20 stammt die Tabelle fast nur aus Fussball und Floorball, über 50 (Männer) sind es zu wenige.
    expect([20, 21, 50, 51].map((a) => wen(matte(a)))).toEqual([[], ['cmj-koivunen-male-21-25'], ['cmj-koivunen-male-46-50'], []])
    expect([55, 56, 63].map((a) => wen(matte(a, { sex: 'female' })))).toEqual([['cmj-koivunen-female-51-55'], [], []])
  })

  test('Optisch: Nachwuchs von 12 bis 15, Perzentil zur Orientierung', () => {
    const sel = selectReferences(CMJ, hoehe(28.5), optisch(14))
    expect([sel.all[0].ruleId, sel.all[0].comparison.orientationPercentile, sel.primary, sel.gap]).toEqual(['cmj-lesinski-male-14', 50, null, 'orientation_only'])
    // Die Sportart ist gemischt, das Niveau nicht.
    expect(wen(optisch(14, { disciplineIds: ['handball'], mainSport: { ...optisch(14).mainSport!, disciplineId: 'handball' } }))).toEqual(['cmj-lesinski-male-14'])
    expect([11, 12, 13, 14, 15, 16].map((a) => wen(optisch(a)).length)).toEqual([0, 1, 1, 1, 1, 0])
    expect([11, 12, 13, 14, 15, 16].map((a) => wen(optisch(a, { sex: 'female' })).length)).toEqual([0, 1, 1, 1, 1, 0])
    // Wo die Rohdaten der Arbeit der Tabelle widersprechen, fehlt die Marke; dazwischen steht nur der Bereich.
    expect(regel('cmj-lesinski-female-13').percentileAnchors).toEqual([40, 50, 60, 80])
    expect(regel('cmj-lesinski-male-13').percentileAnchors).toEqual([20, 40])
    expect([regel('cmj-lesinski-female-12').percentileAnchors, regel('cmj-lesinski-female-12').withheldAnchors]).toEqual([[20, 80], [40, 50, 60]])
    const zwischen = selectReferences(CMJ, hoehe(23.5), optisch(12, { sex: 'female' })).all[0].comparison
    expect([zwischen.orientationPercentile, zwischen.percentileRange]).toEqual([null, { from: 20, to: 80 }])
    expect(selectReferences(CMJ, hoehe(28.4), optisch(13)).all[0].comparison.percentileRange).toEqual({ from: 40, to: null })
  })

  test('Verfahren, Niveau und fehlende Angaben', () => {
    keinVergleich(CMJ, hoehe(27), [
      ['Kraftmessplatte', matte(28, { method: 'force_plate' }), 'other_method'],
      ['Video-App', matte(28, { method: 'video_app' }), 'other_method'],
      ['optisch gemessener Erwachsener', matte(28, { method: 'optical_system' }), 'other_method'],
      ['Nachwuchs auf der Matte', optisch(14, { method: 'contact_mat' }), 'other_method'],
      ['Verfahren nicht angegeben', matte(28, { method: null }), 'no_method'],
      ['Freizeitsport mit 14', person('football', 'recreational', 14, { method: 'optical_system' }), 'other_group'],
      ['Niveau nicht angegeben', person('football', null, 14, { method: 'optical_system' }), 'no_level'],
      ['Abweichung vermerkt', matte(28, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Alter', matte(null), 'no_age'],
      ['ohne Geschlecht', matte(28, { sex: null }), 'no_sex'],
    ])
  })
})

test.describe('Standweitsprung (MoMo, Handball-Nachwuchs)', () => {
  const SLJ = 'standing_broad_jump'
  const weite = (distanceM: number) => ({ distanceM })
  const band = { method: 'tape_measure', protocolVersion: '1.0' } as const
  const kind = (alter: number | null, over: Partial<SubjectContext> = {}) => person(null, null, alter, { ...band, ...over })
  const wen = (s: SubjectContext) => selectReferences(SLJ, weite(1.45), s).all.map((c) => c.ruleId).sort()

  test('Bevölkerung: Perzentil nur zur Orientierung, Meter statt Zentimeter', () => {
    // Quelle, Jungen 10,5 Jahre: P50 = 145,60 cm.
    const sel = selectReferences(SLJ, weite(1.456), kind(10))
    expect([sel.all.map((c) => c.ruleId), sel.all[0].comparison.orientationPercentile, sel.all[0].level, sel.primary, sel.gap]).toEqual([
      ['slj-momo-male-10'], 50, null, null, 'orientation_only',
    ])
    expect(regel('slj-momo-female-4').values![0]).toBe(0.624)
    expect(eintraege('slj-momo-').flatMap((e) => e.values!).every((v) => v > 0.5 && v < 2.5)).toBe(true)
  })

  test('Alter: 4 bis 16, danach keine Zeile', () => {
    expect([3, 4, 16, 17, 30].map((a) => wen(kind(a)))).toEqual([[], ['slj-momo-male-4'], ['slj-momo-male-16'], [], []])
    expect(eintraege('slj-momo-')).toHaveLength(26)
  })

  test('Handball: eigene Gruppe neben der Bevölkerung, nie gemittelt', () => {
    const spieler = (alter: number, niveau: PerformanceLevel = 'competitive', sport = 'handball') => person(sport, niveau, alter, band)
    expect(wen(spieler(12))).toEqual(['slj-krichen-male-u13', 'slj-momo-male-12'])
    const sel = selectReferences(SLJ, weite(1.45), spieler(12))
    expect(sel.all.map((c) => [c.ruleId, c.comparison.orientationPercentile != null, c.level]).sort()).toEqual([
      ['slj-krichen-male-u13', true, null], ['slj-momo-male-12', true, null],
    ])
    expect([sel.primary, sel.percentile]).toEqual([null, null])
    expect([8, 9, 10, 11, 14, 15].map((a) => wen(spieler(a)).filter((id) => id.includes('krichen'))[0] ?? null)).toEqual([
      null, 'slj-krichen-male-u11', 'slj-krichen-male-u11', 'slj-krichen-male-u13', 'slj-krichen-male-u15', null,
    ])
    // Sportart ohne eigene Gruppe oder Freizeitniveau: nur die Bevölkerung.
    expect(wen(spieler(12, 'recreational'))).toEqual(['slj-momo-male-12'])
    expect(wen(spieler(12, 'competitive', 'basketball'))).toEqual(['slj-momo-male-12'])
    expect(wen(spieler(12, 'recreational', 'football'))).toEqual(['slj-momo-male-12'])
    expect(wen(spieler(12, 'competitive', 'football'))).toEqual(['slj-momo-male-12', 'slj-nowak-male-12'])
  })

  test('Protokoll und fehlende Angaben', () => {
    keinVergleich(SLJ, weite(1.45), [
      ['andere Fassung', kind(10, { protocolVersion: '0.9' }), 'other_method'],
      ['Abweichung vermerkt', kind(10, { protocolDeviated: true }), 'protocol_deviation'],
      ['ohne Alter', kind(null), 'no_age'],
      ['ohne Geschlecht', kind(10, { sex: null }), 'no_sex'],
    ])
  })
})

// --- Gruppe C und Welle 2 --------------------------------------------------------

/** Kennungen der passenden Vergleiche, sonst der Grund. */
const befund = (slug: string, values: Record<string, number>, s: SubjectContext) => {
  const sel = selectReferences(slug, values, s)
  return sel.all.length ? sel.all.map((c) => c.ruleId).sort() : sel.gap
}
const frau: Partial<SubjectContext> = { sex: 'female' }

test.describe('Gruppe C: Kraft und Kraftausdauer', () => {
  test('Klimmzüge: nur Obergriff, 17 bis 21; unter den Stützstellen nur der Bereich', () => {
    const s = person(null, null, 19)
    const sel = selectReferences('pull_up_max_reps', { reps: 7, pullGrip: 1 }, s)
    expect([sel.all.map((c) => c.ruleId), sel.all[0].level, sel.primary, sel.gap]).toEqual([['klimmzug-aandstad-male-17-21'], null, null, 'orientation_only'])
    keinVergleich('pull_up_max_reps', { reps: 7 }, [
      ['Griff offen', s, 'no_variant'],
      ['Untergriff', s, 'other_variant', { pullGrip: 3 }],
      ['zu alt', person(null, null, 22), 'no_reference', { pullGrip: 1 }],
    ])
    // Frauen: die Quelle hat senkrechte Züge erst ab P90.
    expect(regel('klimmzug-aandstad-female-17-21').percentileAnchors).toEqual([90, 95])
    expect(selectReferences('pull_up_max_reps', { reps: 0, pullGrip: 1 }, person(null, null, 19, frau)).all[0].comparison.percentileRange).toEqual({ from: null, to: 90 })
  })

  test('Liegestütz: 40 Sekunden, gestreckt und auf den Knien getrennt', () => {
    const s = (alter: number, over = {}) => person(null, null, alter, over)
    expect(befund('modified_push_up_test', { reps: 12, pushUpForm: 1 }, s(35))).toEqual(['liege40-kjaer-male-30-39'])
    expect(befund('modified_push_up_test', { reps: 9, pushUpForm: 2 }, s(55, frau))).toEqual(['liege40-kjaer-knie-female-50-59'])
    keinVergleich('modified_push_up_test', { reps: 12 }, [
      ['ohne Zeitgrenze', s(35), 'other_variant', { pushUpForm: 3 }],
      ['Form offen', s(35), 'no_variant'],
    ])
    // Nur Quartile veröffentlicht: dazwischen steht der Bereich, kein gerechnetes Perzentil.
    for (const [slug, id, extra, person_] of [
      ['modified_push_up_test', 'liege40-kjaer-male-30-39', { pushUpForm: 1 }, s(35)],
      ['vertical_jump_reach', 'reach-kjaer-male-30-39', { takeOff: 1 }, s(35, { method: 'reach_height', protocolVersion: '1.0' })],
    ] as const) {
      const [unten, oben] = regel(id).values!
      const c = selectReferences(slug, { [regel(id).metricKey]: (unten + oben) / 2, ...extra }, person_).all[0].comparison
      expect([c.orientationPercentile ?? c.percentile, c.percentileRange], id).toEqual([null, { from: 25, to: 75 }])
    }
    // Gruppen unter 30 Personen fehlen: Frauen gestreckt ab 50 Jahren.
    expect(selectReferences('modified_push_up_test', { reps: 9, pushUpForm: 1 }, s(55, frau)).all).toEqual([])
  })

  test('Unterarmstütz: nur mit einer erlaubten Korrektur und nur 8 bis 12 Jahre', () => {
    const kind = (alter: number) => person(null, null, alter)
    expect(befund('plank_hold', { durationSeconds: 60, stopRule: 2 }, kind(10))).toEqual(['plank-capl-male-10'])
    keinVergleich('plank_hold', { durationSeconds: 60 }, [
      ['erstes Absinken', kind(10), 'other_variant', { stopRule: 1 }],
      ['Regel offen', kind(10), 'no_variant'],
      ['Erwachsene', kind(30), 'no_reference', { stopRule: 2 }],
    ])
  })

  test('Griffkraft stehend mit gestrecktem Arm: Mittel beider Hände; gebeugt oder sitzend nie gegen diese Gruppe', () => {
    const s = person(null, null, 45)
    const werte = { gripKg: 50, grip_mean_kg: 48, posture: 3 }
    expect(befund('grip_strength', werte, s)).toEqual(['griff-genofit-male-40-49'])
    expect(befund('grip_strength', { ...werte, posture: 1 }, s)).toEqual(['grip-intl-male-45-49'])
    // Ellbogen gebeugt, die Haltung der Anleitung: keine Quelle hat so gemessen.
    expect(befund('grip_strength', { ...werte, posture: 2 }, s)).toBe('other_variant')
    // Nur eine Hand gemessen: es gibt kein Mittel und damit keinen Vergleich.
    expect(selectReferences('grip_strength', { gripKg: 50, posture: 3 }, s).all).toEqual([])
  })
})

test.describe('Gruppe C: Sprung und Wurf', () => {
  test('Sprungreichhöhe: aus dem Stand; Anlauf nie', () => {
    const s = person(null, null, 35, { method: 'reach_height', protocolVersion: '1.0' })
    expect(befund('vertical_jump_reach', { jumpHeightCm: 40, takeOff: 1 }, s)).toEqual(['reach-kjaer-male-30-39'])
    keinVergleich('vertical_jump_reach', { jumpHeightCm: 40 }, [
      ['Anlauf', s, 'other_variant', { takeOff: 2 }],
      // Männer 20–29: 24 Personen, nicht übernommen.
      ['unter 30', { ...s, ageYears: 25 }, 'no_reference', { takeOff: 1 }],
    ])
  })

  test('Squat Jump: 2 Sekunden, optisch, je Sportart eine Gruppe; Meter der Quelle in Zentimeter', () => {
    const optisch = { method: 'optical_system', protocolVersion: '1.0' } as const
    const sel = selectReferences('squat_jump', { jumpHeightCm: 38.5, holdSeconds: 2 }, person('handball', 'elite', 24, optisch))
    expect([sel.all.map((c) => c.ruleId), sel.all[0].comparison.percentFromMean, sel.gap]).toEqual([['sj2-jimenez-handball-male'], expect.closeTo(10, 5), 'mean_only'])
    expect(befund('squat_jump', { jumpHeightCm: 33, holdSeconds: 2 }, person('football', 'competitive', 24, optisch))).toEqual(['sj2-jimenez-football-male'])
    keinVergleich('squat_jump', { jumpHeightCm: 38.5 }, [
      ['3 Sekunden', person('handball', 'elite', 24, optisch), 'other_variant', { holdSeconds: 3 }],
      ['anderes Niveau', person('handball', 'competitive', 24, optisch), 'other_group', { holdSeconds: 2 }],
      ['Kontaktmatte', person('handball', 'elite', 24, { ...optisch, method: 'contact_mat' }), 'other_method', { holdSeconds: 2 }],
    ])
  })

  test('Medizinballwurf: 2 kg, Basketball 13 bis 15', () => {
    const s = (alter: number, sport = 'basketball') => person(sport, 'competitive', alter)
    expect(befund('seated_med_ball_throw', { distanceM: 4, ballKg: 2 }, s(14))).toEqual(['medball-ramos-male-14'])
    for (const [was, werte, wer] of [
      ['3 kg', { ballKg: 3 }, s(14)], ['Handball', { ballKg: 2 }, s(14, 'handball')], ['16 Jahre, 27 Personen', { ballKg: 2 }, s(16)],
    ] as const) expect(selectReferences('seated_med_ball_throw', { distanceM: 4, ...werte }, wer).all, was).toEqual([])
  })
})

test.describe('Gruppe C: Ausdauer und Zeiten', () => {
  test('1000 m: kürzer ist besser; Schüler und Studierende bleiben getrennt', () => {
    const lauf = (s: SubjectContext) => befund('run_1000m', { durationSeconds: 240 }, s)
    expect([14, 17, 20].map((a) => lauf(person(null, null, a)))).toEqual([
      ['lauf1000-china2019-male-13-15'], ['lauf1000-china2019-male-16-18'], ['lauf1000-jiangsu-male-18-24'],
    ])
    expect(lauf(person(null, null, 18))).toEqual(['lauf1000-jiangsu-male-18-24'])
    expect(selectReferences('run_1000m', { durationSeconds: 240 }, person(null, null, 20, frau)).all).toEqual([])
    const schnell = selectReferences('run_1000m', { durationSeconds: 200 }, person(null, null, 20)).all[0]
    expect([schnell.comparison.percentFromMean! > 0, schnell.comparison.percentile, schnell.level]).toEqual([true, null, null])
  })

  test('Rudern: Zeit für Vereinsniveau, Leistung für Elite, nie gemischt', () => {
    const s = (alter: number, niveau: PerformanceLevel, over = {}) => person('rowing', niveau, alter, { method: 'ergometer_display', protocolVersion: '1.0', ...over })
    const werte = { durationSeconds: 450, avg_power_w: 246 }
    expect(regel('rudern-podstawski-male-15-16').mean).toBe(450.6)
    expect(befund('row_2000m', werte, s(16, 'competitive'))).toEqual(['rudern-podstawski-male-15-16'])
    expect(befund('row_2000m', werte, s(17, 'elite'))).toEqual(['rudern-suszter-male-16-18'])
    expect(befund('row_2000m', werte, s(25, 'elite'))).toEqual(['rudern-suszter-male-ab19'])
    expect(selectReferences('row_2000m', werte, s(25, 'elite', frau)).all).toEqual([])
    expect(selectReferences('row_2000m', werte, s(17, 'recreational')).all).toEqual([])
  })

  test('Beep-Test: ganze Stufen gegen geglättete Zwischenwerte, 10 bis 18', () => {
    const s = (alter: number, over = {}) => person(null, null, alter, { method: 'audio_protocol', protocolVersion: '1.0', ...over })
    const [a, b] = [5, 5.9].map((level) => selectReferences('beep_test_20m', { level }, s(12)).all[0].comparison.orientationPercentile)
    expect([a, a === b]).toEqual([expect.closeTo(57.97, 1), true])
    expect(regel('beep-dafis-female-18').percentileAnchors![0]).toBe(10)
    keinVergleich('beep_test_20m', { level: 5 }, [
      ['Erwachsene', s(19), 'no_reference'],
      ['Verfahren offen', s(12, { method: null }), 'no_method'],
    ])
  })

  test('Schwimmen: gesperrt, bis die Rechte an den Ausgangsdaten geklärt sind; eine Zeile hebt die Sperre auf', () => {
    const werte = { durationSeconds: 55, raceTime: 1, poolLengthM: 25 }
    const s = (sport: string, alter = 16) => person(sport, 'competitive', alter)
    for (const [slug, sport] of [
      ['swim_50m', 'freestyle'], ['swim_100m', 'freestyle'], ['swim_400m', 'freestyle'],
      ['swim_100m_backstroke', 'backstroke'], ['swim_100m_breaststroke', 'breaststroke'], ['swim_100m_butterfly', 'butterfly'],
    ] as const) {
      const wahl = selectReferences(slug, werte, s(sport))
      expect(wahl.all, slug).toEqual([])
      expect(wahl.gap, slug).toBe('license_pending')
    }
    const schwimmen = REFERENZBASIS.eintraege.filter((e) => e.gruppe.id === 'schwimmen_kurzbahn')
    expect(referencesFromBase(schwimmen)).toEqual([])
    const sperre = BINDUNG.schwimmen_kurzbahn
    BINDUNG.schwimmen_kurzbahn = 'orientierung'
    try {
      const frei = referencesFromBase(schwimmen)
      expect(frei).toHaveLength(schwimmen.length)
      expect(frei.every((e) => e.orientationOnly && e.direction === 'lower_is_better')).toBe(true)
    } finally {
      BINDUNG.schwimmen_kurzbahn = sperre
    }
  })

  test('Wingate: 7,5 % Bremslast, Fussball; 21 Jahre fehlt in der Quelle', () => {
    const s = (alter: number, niveau: PerformanceLevel = 'competitive', sport = 'football') => person(sport, niveau, alter)
    const werte = { avgPowerW: 600, brakeLoad: 75 }
    expect([15, 20, 21, 22, 39, 40].map((a) => selectReferences('wingate_30s', werte, s(a)).all.map((c) => c.ruleId)[0] ?? null)).toEqual([
      'wingate-nikolaidis-male-15', 'wingate-nikolaidis-male-20', null, 'wingate-nikolaidis-male-ab22', 'wingate-nikolaidis-male-ab22', null,
    ])
    for (const [was, w, wer] of [['9 %', { ...werte, brakeLoad: 90 }, s(15)], ['Radsport', werte, s(15, 'competitive', 'road_cycling')], ['Freizeit', werte, s(25, 'recreational')]] as const) {
      expect(selectReferences('wingate_30s', w, wer).all, was).toEqual([])
    }
  })

  test('Fran und Grace: selbst gemeldet, nur Abstand zum Mittel; Fran ohne Frauen', () => {
    const s = (alter: number, over = {}) => person('functional_fitness', 'recreational', alter, over)
    const sel = selectReferences('fran', { durationSeconds: 300, workoutLoad: 1 }, s(25))
    expect([sel.all.map((c) => c.ruleId), sel.all[0].comparison.percentile, sel.gap]).toEqual([['fran-mangine-male-18-34'], null, 'mean_only'])
    expect(befund('grace', { durationSeconds: 200, workoutLoad: 1 }, s(40, frau))).toEqual(['grace-mangine-female-ab35'])
    expect(selectReferences('fran', { durationSeconds: 300, workoutLoad: 1 }, s(25, frau)).all).toEqual([])
    // Angepasste oder nicht genannte Last: kein Vergleich.
    expect(selectReferences('fran', { durationSeconds: 300, workoutLoad: 2 }, s(25))).toMatchObject({ all: [], gap: 'other_variant' })
    expect(selectReferences('fran', { durationSeconds: 300 }, s(25))).toMatchObject({ all: [], gap: 'no_variant' })
    expect(selectReferences('fran', { durationSeconds: 300, workoutLoad: 1 }, person('football', 'elite', 25)).all).toEqual([])
  })
})

// --- In der Oberfläche ---------------------------------------------------------

test('Ergebnis Kniebeuge: Perzentil, Quelle, Lizenz, Hinweis und Prüfstand stehen beim Vergleich', async ({ page }) => {
  const { openGuest } = await import('./helpers')
  await openGuest(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    Object.assign(store.athletes[0].profile, { sex: 'male', birthDate: '1996-01-01', disciplineId: 'powerlifting', performanceLevel: 'competitive' })
    store.athletes[0].biometrics = [{ id: 'b1', measuredOn: '2026-01-01', bodyWeightKg: 80, createdAt: '2026-01-01T08:00:00.000Z' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  })
  await page.goto('/tests/back_squat_1rm', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Kraftdreikampf ohne unterstützende Ausrüstung/).first()).toBeVisible()
  await page.getByLabel(/^Gewicht/).fill('180')
  await page.getByLabel(/^Wiederholungen/).fill('1')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await page.waitForURL('**/ergebnis/**')

  await expect(page.getByText(/Kraftdreikampf ohne unterstützende Ausrüstung, Wettkampfeinträge: Kniebeuge/).first()).toBeVisible()
  await expect(page.getByTestId('result-standing').first()).toHaveText(/^Perzentil \d+$/)
  await page.getByTestId('result-sources').first().locator('summary').click()
  await expect(page.getByText(/van den Hoek et al\. \(2024\).*CC BY 4\.0/).first()).toBeVisible()
  await expect(page.getByTestId('result-sources').first()).toContainText('nicht die Bevölkerung')
  await expect(page.getByTestId('read-by-ai').first()).toContainText('noch nicht von einer Fachperson geprüft')
})
